import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db.js';
import { ApiError, asyncHandler, ok, referenceCode } from '../utils/helpers.js';
import { audit } from '../utils/audit.js';
import { flattenFiles, discardFiles } from '../middleware/upload.js';
import {
  applyStatusChange, canAccessIncident, incidentInclude, serializeIncident, serializeForMap,
  suggestedTeams, findDuplicates, PUBLIC_MAP_STATUSES, OPEN_STATUSES,
} from '../services/incident.service.js';
import { notify, notifyRole, notifyTeam, broadcastIncident } from '../services/notification.service.js';
import { suggestCategory } from '../services/chatbot.service.js';
import { recomputeFromAssignments } from './assignment.controller.js';

const bool = z.union([z.boolean(), z.enum(['true', 'false'])]).transform((v) => v === true || v === 'true');
const STATUSES = ['SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED', 'ASSIGNED', 'RESPONDING', 'RESOLVED', 'REJECTED', 'UNABLE_TO_RESOLVE', 'REOPENED', 'CANCELLED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export const createSchema = z.object({
  title: z.string().trim().min(3).max(120),
  categoryId: z.string().uuid(),
  description: z.string().trim().min(10, 'Please describe what happened (at least 10 characters)').max(4000),
  occurredAt: z.coerce.date().refine((d) => d.getTime() < Date.now() + 5 * 60_000, 'Date cannot be in the future'),
  latitude: z.coerce.number().min(3).max(15),   // Ethiopia bounds
  longitude: z.coerce.number().min(33).max(48),
  locationSource: z.enum(['GPS', 'MANUAL']).default('GPS'),
  accuracyM: z.coerce.number().min(0).max(100000).optional(),
  address: z.string().trim().max(250).optional(),
  neighborhood: z.string().trim().max(80).optional(),
  anonymous: bool.default(false),
  language: z.enum(['en', 'am', 'om', 'ti']).default('en'),
});

export const listSchema = z.object({
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  categoryId: z.string().uuid().optional(),
  neighborhood: z.string().max(80).optional(),
  q: z.string().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

function scopeWhere(user) {
  if (user.role === 'RESIDENT') return { reporterId: user.id };
  if (user.role === 'TEAM') return { assignments: { some: { teamId: { in: user.teamIds }, status: { not: 'CANCELLED' } } } };
  return {};
}

function filterWhere(q) {
  const w = {};
  if (q.status) w.status = q.status;
  if (q.priority) w.priority = q.priority;
  if (q.categoryId) w.categoryId = q.categoryId;
  if (q.neighborhood) w.neighborhood = { equals: q.neighborhood, mode: 'insensitive' };
  if (q.from || q.to) {
    w.createdAt = {};
    if (q.from) w.createdAt.gte = q.from;
    if (q.to) w.createdAt.lt = new Date(q.to.getTime() + 86_400_000);
  }
  if (q.q) {
    w.OR = [
      { title: { contains: q.q, mode: 'insensitive' } },
      { referenceCode: { contains: q.q, mode: 'insensitive' } },
      { address: { contains: q.q, mode: 'insensitive' } },
      { neighborhood: { contains: q.q, mode: 'insensitive' } },
    ];
  }
  return w;
}

export const create = asyncHandler(async (req, res) => {
  const files = flattenFiles(req);
  try {
    const d = req.body;
    const category = await prisma.incidentCategory.findFirst({ where: { id: d.categoryId, isActive: true } });
    if (!category) throw new ApiError(422, 'Unknown category', 'VALIDATION_ERROR');

    const incident = await prisma.$transaction(async (tx) => {
      const inc = await tx.incident.create({
        data: {
          referenceCode: referenceCode(),
          title: d.title, description: d.description, categoryId: d.categoryId,
          priority: category.defaultPriority,
          latitude: d.latitude, longitude: d.longitude, locationSource: d.locationSource, accuracyM: d.accuracyM,
          address: d.address || null, neighborhood: d.neighborhood || null,
          occurredAt: d.occurredAt, reporterId: req.user.id, anonymous: d.anonymous, language: d.language,
          media: {
            create: files.map((f) => ({
              kind: f.kind, origin: 'REPORT', storageKey: f.storageKey, mimeType: f.detectedMime,
              sizeBytes: f.size, originalName: f.originalname?.slice(0, 120), uploadedById: req.user.id,
            })),
          },
        },
        include: { category: true },
      });
      await tx.incidentStatusHistory.create({ data: { incidentId: inc.id, fromStatus: null, toStatus: 'SUBMITTED', changedById: req.user.id } });
      return inc;
    });

    req.filesConsumed = true;
    await audit(req, 'incident.create', 'Incident', incident.id, { referenceCode: incident.referenceCode });
    await notify({ userIds: [req.user.id], type: 'INCIDENT_RECEIVED', params: { code: incident.referenceCode }, incidentId: incident.id });
    await notifyRole('ADMIN', { type: 'NEW_INCIDENT', params: { code: incident.referenceCode, category: category.key }, incidentId: incident.id });
    await broadcastIncident(incident, 'incident:created');
    ok(res, { id: incident.id, referenceCode: incident.referenceCode, status: incident.status }, undefined, 201);
  } catch (err) {
    discardFiles(req);
    throw err;
  }
});

export const list = asyncHandler(async (req, res) => {
  const q = req.query;
  const where = { AND: [scopeWhere(req.user), filterWhere(q)] };
  const [total, rows] = await Promise.all([
    prisma.incident.count({ where }),
    prisma.incident.findMany({
      where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      include: { category: true, assignments: { select: { teamId: true, status: true, team: { select: { id: true, name: true, type: true } } } } },
    }),
  ]);
  const data = rows.map((r) => ({
    ...serializeIncident(r, req.user),
    assignments: r.assignments.map((a) => ({ status: a.status, team: a.team })),
  }));
  ok(res, data, { page: q.page, limit: q.limit, total, pages: Math.ceil(total / q.limit) });
});

export const get = asyncHandler(async (req, res) => {
  const incident = await prisma.incident.findUnique({ where: { id: req.params.id }, include: incidentInclude });
  if (!incident || !canAccessIncident(req.user, incident)) throw new ApiError(404, 'Incident not found', 'NOT_FOUND');
  const data = serializeIncident(incident, req.user);
  if (req.user.role === 'ADMIN') data.suggestedTeams = (await suggestedTeams(incident.categoryId)).map((t) => ({ id: t.id, name: t.name, type: t.type }));
  ok(res, data);
});

export const mapData = asyncHandler(async (req, res) => {
  const q = req.query;
  let where;
  if (req.user.role === 'RESIDENT') {
    where = { OR: [{ status: { in: PUBLIC_MAP_STATUSES }, updatedAt: { gte: new Date(Date.now() - 7 * 86_400_000) } }, { status: { in: PUBLIC_MAP_STATUSES.filter((s) => s !== 'RESOLVED') } }, { reporterId: req.user.id }] };
  } else {
    where = scopeWhere(req.user);
  }
  const rows = await prisma.incident.findMany({
    where: { AND: [where, filterWhere(q)] }, orderBy: { createdAt: 'desc' }, take: 1000,
    include: { category: true },
  });
  ok(res, rows.map((r) => serializeForMap(r, req.user)));
});

export const cancel = asyncHandler(async (req, res) => {
  const inc = await prisma.incident.findUnique({ where: { id: req.params.id } });
  if (!inc || inc.reporterId !== req.user.id) throw new ApiError(404, 'Incident not found', 'NOT_FOUND');
  if (!['SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED'].includes(inc.status)) {
    throw new ApiError(409, 'This report can no longer be cancelled because it has already been assigned.', 'INVALID_TRANSITION');
  }
  const r = await prisma.$transaction((tx) => applyStatusChange({ incidentId: inc.id, to: 'CANCELLED', userId: req.user.id, note: req.body?.reason, tx }));
  await audit(req, 'incident.cancel', 'Incident', inc.id);
  await notifyRole('ADMIN', { type: 'STATUS_CHANGED', params: { code: inc.referenceCode, status: 'CANCELLED' }, incidentId: inc.id });
  await broadcastIncident(r.incident);
  ok(res, { status: r.to });
});

export const statusSchema = z.object({
  status: z.enum(STATUSES),
  note: z.string().trim().max(1000).optional(),
  priority: z.enum(PRIORITIES).optional(),
});

// Admin: verify / reject / under verification / reopen / etc.
export const changeStatus = asyncHandler(async (req, res) => {
  const { status, note, priority } = req.body;
  if (['ASSIGNED', 'RESPONDING'].includes(status)) {
    throw new ApiError(400, 'Assigned/Responding are set by assigning a team and by the team response.', 'VALIDATION_ERROR');
  }
  if (['REJECTED', 'REOPENED', 'UNABLE_TO_RESOLVE'].includes(status) && !note) {
    throw new ApiError(422, 'An explanation is required for this status.', 'VALIDATION_ERROR', [{ field: 'note', message: 'Required' }]);
  }
  const r = await prisma.$transaction(async (tx) => {
    const res1 = await applyStatusChange({ incidentId: req.params.id, to: status, userId: req.user.id, note, tx });
    if (priority) await tx.incident.update({ where: { id: req.params.id }, data: { priority } });
    return res1;
  });
  await audit(req, 'incident.status', 'Incident', r.incident.id, { from: r.from, to: r.to });
  await notify({ userIds: [r.incident.reporterId], type: 'STATUS_CHANGED', params: { code: r.incident.referenceCode, status: r.to }, incidentId: r.incident.id });
  await broadcastIncident(r.incident);
  ok(res, { status: r.to });
});

export const updatePrioritySchema = z.object({ priority: z.enum(PRIORITIES), categoryId: z.string().uuid().optional() });
export const updateClassification = asyncHandler(async (req, res) => {
  const inc = await prisma.incident.update({ where: { id: req.params.id }, data: { priority: req.body.priority, ...(req.body.categoryId ? { categoryId: req.body.categoryId } : {}) } });
  await audit(req, 'incident.classify', 'Incident', inc.id, req.body);
  await broadcastIncident(inc);
  ok(res, { priority: inc.priority, categoryId: inc.categoryId });
});

export const requestInfoSchema = z.object({ message: z.string().trim().min(5).max(1000) });
export const requestInfo = asyncHandler(async (req, res) => {
  const inc = await prisma.incident.findUnique({ where: { id: req.params.id } });
  if (!inc) throw new ApiError(404, 'Incident not found', 'NOT_FOUND');
  await prisma.$transaction(async (tx) => {
    await tx.incidentNote.create({ data: { incidentId: inc.id, authorId: req.user.id, authorRole: 'ADMIN', body: req.body.message, isPublic: true } });
    if (inc.status === 'SUBMITTED') await applyStatusChange({ incidentId: inc.id, to: 'UNDER_VERIFICATION', userId: req.user.id, note: 'More information requested', tx });
  });
  await notify({ userIds: [inc.reporterId], type: 'INFO_REQUESTED', params: { code: inc.referenceCode }, incidentId: inc.id });
  await broadcastIncident(inc);
  ok(res, { requested: true });
});

export const noteSchema = z.object({ body: z.string().trim().min(1).max(2000), isPublic: bool.optional() });
export const addNote = asyncHandler(async (req, res) => {
  const inc = await prisma.incident.findUnique({ where: { id: req.params.id }, include: { assignments: true } });
  if (!inc || !canAccessIncident(req.user, inc)) throw new ApiError(404, 'Incident not found', 'NOT_FOUND');
  if (req.user.role === 'AUTHORITY') throw new ApiError(403, 'Not allowed', 'FORBIDDEN');
  const isResident = req.user.role === 'RESIDENT';
  const note = await prisma.incidentNote.create({
    data: {
      incidentId: inc.id, authorId: req.user.id, authorRole: req.user.role, body: req.body.body,
      isPublic: isResident ? true : Boolean(req.body.isPublic),
      teamId: req.user.role === 'TEAM' ? inc.assignments.find((a) => req.user.teamIds.includes(a.teamId))?.teamId : null,
    },
  });
  if (isResident) await notifyRole('ADMIN', { type: 'NOTE_ADDED', params: { code: inc.referenceCode }, incidentId: inc.id });
  else if (note.isPublic) await notify({ userIds: [inc.reporterId], type: 'NOTE_ADDED', params: { code: inc.referenceCode }, incidentId: inc.id });
  for (const a of inc.assignments.filter((x) => !['DECLINED', 'CANCELLED'].includes(x.status))) {
    if (!(req.user.role === 'TEAM' && req.user.teamIds.includes(a.teamId))) await notifyTeam(a.teamId, { type: 'NOTE_ADDED', params: { code: inc.referenceCode }, incidentId: inc.id });
  }
  await broadcastIncident(inc);
  ok(res, { id: note.id }, undefined, 201);
});

export const assignSchema = z.object({
  teamId: z.string().uuid(),
  priority: z.enum(PRIORITIES).optional(),
  note: z.string().trim().max(1000).optional(),
});
export const assign = asyncHandler(async (req, res) => {
  const { teamId, priority, note } = req.body;
  const team = await prisma.responseTeam.findFirst({ where: { id: teamId, isActive: true } });
  if (!team) throw new ApiError(404, 'Team not found', 'NOT_FOUND');

  const result = await prisma.$transaction(async (tx) => {
    const inc = await tx.incident.findUnique({ where: { id: req.params.id } });
    if (!inc) throw new ApiError(404, 'Incident not found', 'NOT_FOUND');
    if (!['VERIFIED', 'ASSIGNED', 'RESPONDING', 'UNABLE_TO_RESOLVE', 'REOPENED'].includes(inc.status)) {
      throw new ApiError(409, 'Verify the incident before assigning a team.', 'INVALID_TRANSITION');
    }
    const dupe = await tx.incidentAssignment.findFirst({ where: { incidentId: inc.id, teamId, status: { in: ['PENDING', 'ACCEPTED', 'RESPONDING', 'ON_HOLD'] } } });
    if (dupe) throw new ApiError(409, 'This team is already assigned.', 'CONFLICT');

    if (inc.status === 'REOPENED') await applyStatusChange({ incidentId: inc.id, to: 'VERIFIED', userId: req.user.id, note: 'Verified after reopening', tx });
    const assignment = await tx.incidentAssignment.create({ data: { incidentId: inc.id, teamId, assignedById: req.user.id } });
    const sc = await applyStatusChange({ incidentId: inc.id, to: 'ASSIGNED', userId: req.user.id, note: note || `Assigned to ${team.name}`, tx, allowSame: true });
    if (priority) await tx.incident.update({ where: { id: inc.id }, data: { priority } });
    if (note) await tx.incidentNote.create({ data: { incidentId: inc.id, authorId: req.user.id, authorRole: 'ADMIN', teamId, body: note, isPublic: false } });
    return { inc: sc.incident, assignment };
  });

  await audit(req, 'incident.assign', 'Incident', result.inc.id, { teamId });
  await notifyTeam(teamId, { type: 'NEW_ASSIGNMENT', params: { code: result.inc.referenceCode }, incidentId: result.inc.id });
  // Wording says "assigned in SafeCity": it does not claim an emergency service accepted or dispatched.
  await notify({ userIds: [result.inc.reporterId], type: 'ASSIGNED_RESIDENT', params: { code: result.inc.referenceCode, teamType: team.type }, incidentId: result.inc.id });
  await broadcastIncident(result.inc);
  ok(res, { assignmentId: result.assignment.id }, undefined, 201);
});

export const unassign = asyncHandler(async (req, res) => {
  const a = await prisma.incidentAssignment.findUnique({ where: { id: req.params.assignmentId } });
  if (!a || a.incidentId !== req.params.id) throw new ApiError(404, 'Assignment not found', 'NOT_FOUND');
  if (['RESOLVED', 'CANCELLED', 'DECLINED'].includes(a.status)) throw new ApiError(409, 'Assignment is already closed', 'CONFLICT');
  await prisma.incidentAssignment.update({ where: { id: a.id }, data: { status: 'CANCELLED', completedAt: new Date() } });
  const inc = await recomputeFromAssignments(a.incidentId, req.user.id, 'Assignment cancelled by administrator');
  await audit(req, 'incident.unassign', 'Incident', a.incidentId, { teamId: a.teamId });
  await notifyTeam(a.teamId, { type: 'ASSIGNMENT_CANCELLED', params: { code: inc.referenceCode }, incidentId: inc.id });
  ok(res, { cancelled: true });
});

export const duplicatesSchema = z.object({
  latitude: z.coerce.number().min(3).max(15),
  longitude: z.coerce.number().min(33).max(48),
  categoryId: z.string().uuid(),
});
export const duplicates = asyncHandler(async (req, res) => {
  ok(res, await findDuplicates(req.body));
});

export const markDuplicateSchema = z.object({ duplicateOfId: z.string().uuid() });
export const markDuplicate = asyncHandler(async (req, res) => {
  if (req.body.duplicateOfId === req.params.id) throw new ApiError(422, 'An incident cannot duplicate itself', 'VALIDATION_ERROR');
  const original = await prisma.incident.findUnique({ where: { id: req.body.duplicateOfId } });
  if (!original) throw new ApiError(404, 'Original incident not found', 'NOT_FOUND');
  const inc = await prisma.incident.update({ where: { id: req.params.id }, data: { duplicateOfId: original.id } });
  await audit(req, 'incident.duplicate', 'Incident', inc.id, { of: original.id });
  ok(res, { duplicateOfId: original.id });
});

export const suggestSchema = z.object({ text: z.string().trim().min(5).max(2000), language: z.enum(['en', 'am', 'om', 'ti']).default('en') });
export const suggest = asyncHandler(async (req, res) => {
  const categories = await prisma.incidentCategory.findMany({ where: { isActive: true } });
  const r = await suggestCategory(req.body.text, categories, req.body.language);
  ok(res, { categoryId: r.category?.id ?? null, source: r.source });
});
