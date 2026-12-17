import { z } from 'zod';
import { prisma } from '../config/db.js';
import { ApiError, asyncHandler, ok } from '../utils/helpers.js';
import { audit } from '../utils/audit.js';
import { flattenFiles, discardFiles } from '../middleware/upload.js';
import { applyStatusChange, canTransition } from '../services/incident.service.js';
import { notify, notifyRole, broadcastIncident } from '../services/notification.service.js';

const ACTIVE = ['PENDING', 'ACCEPTED', 'RESPONDING', 'ON_HOLD'];
const bool = z.union([z.boolean(), z.enum(['true', 'false'])]).transform((v) => v === true || v === 'true');

/**
 * Derives the incident status from all of its assignments so that several teams
 * (e.g. Police + Medical) can work on one incident.
 */
export async function recomputeFromAssignments(incidentId, userId, note) {
  const incident = await prisma.incident.findUnique({ where: { id: incidentId } });
  const all = await prisma.incidentAssignment.findMany({ where: { incidentId } });
  const live = all.filter((a) => !['DECLINED', 'CANCELLED'].includes(a.status));

  let target = incident.status;
  if (['ASSIGNED', 'RESPONDING', 'UNABLE_TO_RESOLVE'].includes(incident.status) || incident.status === 'RESOLVED') {
    if (live.length === 0) target = 'VERIFIED';
    else if (live.every((a) => a.status === 'RESOLVED')) target = 'RESOLVED';
    else if (live.some((a) => ['RESPONDING', 'ON_HOLD'].includes(a.status))) target = 'RESPONDING';
    else if (live.every((a) => ['RESOLVED', 'UNABLE_TO_RESOLVE'].includes(a.status))) target = 'UNABLE_TO_RESOLVE';
    else if (live.some((a) => ['PENDING', 'ACCEPTED'].includes(a.status))) target = incident.status === 'RESPONDING' ? 'RESPONDING' : 'ASSIGNED';
  }
  if (target !== incident.status && canTransition(incident.status, target)) {
    const r = await prisma.$transaction((tx) => applyStatusChange({ incidentId, to: target, userId, note, tx }));
    return r.incident;
  }
  return incident;
}

async function loadOwnAssignment(req) {
  const a = await prisma.incidentAssignment.findUnique({ where: { id: req.params.id }, include: { incident: { include: { category: true } }, team: true } });
  if (!a || !req.user.teamIds.includes(a.teamId)) throw new ApiError(404, 'Assignment not found', 'NOT_FOUND');
  return a;
}

export const listMine = asyncHandler(async (req, res) => {
  const { tab } = req.query; // new | accepted | active | completed | all
  const statusFilter = {
    new: ['PENDING'],
    accepted: ['ACCEPTED'],
    active: ['RESPONDING', 'ON_HOLD'],
    completed: ['RESOLVED', 'UNABLE_TO_RESOLVE', 'DECLINED', 'CANCELLED'],
  }[tab];
  const where = { teamId: { in: req.user.teamIds }, ...(statusFilter ? { status: { in: statusFilter } } : {}) };
  const rows = await prisma.incidentAssignment.findMany({
    where, orderBy: { createdAt: 'desc' }, take: 200,
    include: { team: { select: { id: true, name: true, type: true } }, incident: { include: { category: true } } },
  });
  const counts = await prisma.incidentAssignment.groupBy({ by: ['status'], where: { teamId: { in: req.user.teamIds } }, _count: true });
  const c = Object.fromEntries(counts.map((x) => [x.status, x._count]));
  ok(res, rows.map((a) => ({
    id: a.id, status: a.status, createdAt: a.createdAt, respondedAt: a.respondedAt, completedAt: a.completedAt, declineReason: a.declineReason,
    team: a.team,
    incident: {
      id: a.incident.id, referenceCode: a.incident.referenceCode, title: a.incident.title, status: a.incident.status,
      priority: a.incident.priority, category: a.incident.category, latitude: a.incident.latitude, longitude: a.incident.longitude,
      address: a.incident.address, neighborhood: a.incident.neighborhood, createdAt: a.incident.createdAt,
    },
  })), {
    counts: {
      new: c.PENDING || 0, accepted: c.ACCEPTED || 0,
      active: (c.RESPONDING || 0) + (c.ON_HOLD || 0),
      completed: (c.RESOLVED || 0) + (c.UNABLE_TO_RESOLVE || 0) + (c.DECLINED || 0) + (c.CANCELLED || 0),
    },
  });
});

export const respondSchema = z.object({
  decision: z.enum(['ACCEPT', 'DECLINE']),
  reason: z.string().trim().max(500).optional(),
});
export const respond = asyncHandler(async (req, res) => {
  const a = await loadOwnAssignment(req);
  if (a.status !== 'PENDING') throw new ApiError(409, 'This assignment has already been answered.', 'INVALID_TRANSITION');
  const { decision, reason } = req.body;
  if (decision === 'DECLINE' && !reason) throw new ApiError(422, 'Please give a reason for declining.', 'VALIDATION_ERROR', [{ field: 'reason', message: 'Required' }]);

  await prisma.incidentAssignment.update({
    where: { id: a.id },
    data: decision === 'ACCEPT' ? { status: 'ACCEPTED', respondedAt: new Date() } : { status: 'DECLINED', declineReason: reason, respondedAt: new Date(), completedAt: new Date() },
  });
  await prisma.incidentStatusHistory.create({
    data: { incidentId: a.incidentId, fromStatus: a.incident.status, toStatus: a.incident.status, changedById: req.user.id, note: decision === 'ACCEPT' ? `${a.team.name} accepted the assignment` : `${a.team.name} declined: ${reason}` },
  });
  const inc = await recomputeFromAssignments(a.incidentId, req.user.id, decision === 'DECLINE' ? `All assignments declined or cancelled` : undefined);
  await audit(req, `assignment.${decision.toLowerCase()}`, 'IncidentAssignment', a.id);

  if (decision === 'ACCEPT') {
    await notify({ userIds: [inc.reporterId], type: 'TEAM_ACCEPTED', params: { code: inc.referenceCode, teamType: a.team.type }, incidentId: inc.id });
  }
  await notifyRole('ADMIN', { type: decision === 'ACCEPT' ? 'ASSIGNMENT_ACCEPTED' : 'ASSIGNMENT_DECLINED', params: { code: inc.referenceCode, team: a.team.name }, incidentId: inc.id });
  await broadcastIncident(inc);
  ok(res, { status: decision === 'ACCEPT' ? 'ACCEPTED' : 'DECLINED' });
});

export const progressSchema = z.object({
  status: z.enum(['RESPONDING', 'ON_HOLD', 'RESOLVED', 'UNABLE_TO_RESOLVE']),
  note: z.string().trim().max(2000).optional(),
  isPublic: bool.default(true),
});
export const progress = asyncHandler(async (req, res) => {
  try {
    const a = await loadOwnAssignment(req);
    const { status, note, isPublic } = req.body;
    if (!['ACCEPTED', 'RESPONDING', 'ON_HOLD'].includes(a.status)) {
      throw new ApiError(409, 'Accept the assignment before updating its progress.', 'INVALID_TRANSITION');
    }
    if (['RESOLVED', 'UNABLE_TO_RESOLVE', 'ON_HOLD'].includes(status) && !note) {
      throw new ApiError(422, 'Please add a note explaining the outcome.', 'VALIDATION_ERROR', [{ field: 'note', message: 'Required' }]);
    }
    const files = flattenFiles(req);

    await prisma.$transaction(async (tx) => {
      const data = { status };
      if (status === 'RESPONDING' && !a.startedAt) data.startedAt = new Date();
      if (['RESOLVED', 'UNABLE_TO_RESOLVE'].includes(status)) data.completedAt = new Date();
      await tx.incidentAssignment.update({ where: { id: a.id }, data });
      if (note || files.length) {
        const n = await tx.incidentNote.create({
          data: { incidentId: a.incidentId, authorId: req.user.id, authorRole: 'TEAM', teamId: a.teamId, body: note || `(${status})`, isPublic },
        });
        if (files.length) {
          await tx.incidentMedia.createMany({
            data: files.map((f) => ({ incidentId: a.incidentId, noteId: n.id, kind: f.kind, origin: 'EVIDENCE', storageKey: f.storageKey, mimeType: f.detectedMime, sizeBytes: f.size, originalName: f.originalname?.slice(0, 120), uploadedById: req.user.id })),
          });
        }
      }
    });

    req.filesConsumed = true;
    const inc = await recomputeFromAssignments(a.incidentId, req.user.id, note ? `${a.team.name}: ${note}` : undefined);
    await audit(req, 'assignment.progress', 'IncidentAssignment', a.id, { status });
    if (isPublic || ['RESOLVED', 'UNABLE_TO_RESOLVE'].includes(status)) {
      await notify({ userIds: [inc.reporterId], type: 'STATUS_CHANGED', params: { code: inc.referenceCode, status: inc.status }, incidentId: inc.id });
    }
    await notifyRole('ADMIN', { type: 'TEAM_UPDATE', params: { code: inc.referenceCode, team: a.team.name, status }, incidentId: inc.id });
    await broadcastIncident(inc);
    ok(res, { assignmentStatus: status, incidentStatus: inc.status });
  } catch (err) {
    discardFiles(req);
    throw err;
  }
});
