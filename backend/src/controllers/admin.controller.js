import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { ApiError, asyncHandler, ok, normalizePhone } from '../utils/helpers.js';
import { audit } from '../utils/audit.js';

const LANGS = ['en', 'am', 'om', 'ti'];
const pw = z.string().min(8).max(100).regex(/[A-Za-z]/).regex(/\d/);
const optStr = (n) => z.string().trim().max(n).nullable().optional();
const phoneField = z.string().trim().transform(normalizePhone)
  .refine((v) => /^\+?\d{7,15}$/.test(v), 'Invalid phone number');
// ---------------- Users ----------------
export const userListSchema = z.object({
  q: z.string().max(100).optional(),
  role: z.enum(['RESIDENT', 'ADMIN', 'TEAM', 'AUTHORITY']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export const listUsers = asyncHandler(async (req, res) => {
  const { q, role, page, limit } = req.query;
  const where = {
    deletedAt: null,
    ...(role ? { role } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, lastLoginAt: true, createdAt: true, teamMemberships: { select: { team: { select: { id: true, name: true } } } } },
    }),
  ]);
  ok(res, rows.map((u) => ({ ...u, teams: u.teamMemberships.map((m) => m.team), teamMemberships: undefined })), { page, limit, total, pages: Math.ceil(total / limit) });
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
   email: z.string().trim().toLowerCase().email().optional().or(z.literal('').transform(() => undefined)),
  phone: phoneField,
  password: pw,
  role: z.enum(['RESIDENT', 'ADMIN', 'TEAM', 'AUTHORITY']),
  teamIds: z.array(z.string().uuid()).default([]),
});
export const createUser = asyncHandler(async (req, res) => {
  const { teamIds, password, ...d } = req.body;
  if (d.role === 'TEAM' && !teamIds.length) throw new ApiError(422, 'Choose at least one team for a response-team account.', 'VALIDATION_ERROR');
  const user = await prisma.user.create({
    data: { ...d, passwordHash: await bcrypt.hash(password, 12), preference: { create: {} }, teamMemberships: { create: d.role === 'TEAM' ? teamIds.map((teamId) => ({ teamId })) : [] } },
  });
  await audit(req, 'admin.user_create', 'User', user.id, { role: user.role });
  ok(res, { id: user.id }, undefined, 201);
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
    phone: phoneField.optional(),
  role: z.enum(['RESIDENT', 'ADMIN', 'TEAM', 'AUTHORITY']).optional(),
  isActive: z.boolean().optional(),
  teamIds: z.array(z.string().uuid()).optional(),
  newPassword: pw.optional(),
});
export const updateUser = asyncHandler(async (req, res) => {
  const { teamIds, newPassword, ...d } = req.body;
  if (req.params.id === req.user.id && (d.isActive === false || (d.role && d.role !== 'ADMIN'))) {
    throw new ApiError(409, 'You cannot deactivate or demote your own account.', 'CONFLICT');
  }
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: req.params.id }, data: { ...d, ...(newPassword ? { passwordHash: await bcrypt.hash(newPassword, 12), failedLogins: 0, lockedUntil: null } : {}) } });
    if (teamIds) {
      await tx.teamMember.deleteMany({ where: { userId: req.params.id } });
      await tx.teamMember.createMany({ data: teamIds.map((teamId) => ({ userId: req.params.id, teamId })) });
    }
  });
  await audit(req, 'admin.user_update', 'User', req.params.id, { ...d, passwordReset: Boolean(newPassword) });
  ok(res, { updated: true });
});

// ---------------- Teams ----------------
export const TEAM_TYPES = ['FIRE', 'POLICE', 'MEDICAL', 'TRAFFIC', 'FLOOD', 'INFRASTRUCTURE', 'WASTE', 'OTHER'];
export const teamSchema = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(TEAM_TYPES),
  description: optStr(300),
  isActive: z.boolean().default(true),
});
export const listTeams = asyncHandler(async (_req, res) => {
  const teams = await prisma.responseTeam.findMany({
    orderBy: { name: 'asc' },
    include: { members: { include: { user: { select: { id: true, name: true, email: true } } } }, _count: { select: { assignments: true } } },
  });
  ok(res, teams.map((t) => ({ id: t.id, name: t.name, type: t.type, description: t.description, isActive: t.isActive, assignmentCount: t._count.assignments, members: t.members.map((m) => m.user) })));
});
export const createTeam = asyncHandler(async (req, res) => {
  const t = await prisma.responseTeam.create({ data: req.body });
  await audit(req, 'admin.team_create', 'ResponseTeam', t.id);
  ok(res, t, undefined, 201);
});
export const updateTeam = asyncHandler(async (req, res) => {
  const t = await prisma.responseTeam.update({ where: { id: req.params.id }, data: req.body });
  await audit(req, 'admin.team_update', 'ResponseTeam', t.id);
  ok(res, t);
});

// ---------------- Categories + routing ----------------
export const categorySchema = z.object({
  key: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, 'Lowercase letters, numbers and dashes only'),
  nameEn: z.string().trim().min(2).max(80),
  nameAm: optStr(80), nameOm: optStr(80), nameTi: optStr(80),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#64748B'),
  icon: z.string().trim().max(40).default('alert-triangle'),
  defaultPriority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  isEmergency: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  teamIds: z.array(z.string().uuid()).default([]), // ordered: first = primary suggestion
});
const categoryShape = (c) => ({ ...c, teams: (c.routes || []).sort((a, b) => a.sortOrder - b.sortOrder).map((r) => ({ id: r.team.id, name: r.team.name, type: r.team.type })), routes: undefined });

export const listCategoriesAdmin = asyncHandler(async (_req, res) => {
  const cats = await prisma.incidentCategory.findMany({ orderBy: { sortOrder: 'asc' }, include: { routes: { include: { team: true } } } });
  ok(res, cats.map(categoryShape));
});
export const createCategory = asyncHandler(async (req, res) => {
  const { teamIds, ...d } = req.body;
  const c = await prisma.incidentCategory.create({ data: { ...d, routes: { create: teamIds.map((teamId, i) => ({ teamId, sortOrder: i })) } } });
  await audit(req, 'admin.category_create', 'IncidentCategory', c.id);
  ok(res, c, undefined, 201);
});
export const updateCategory = asyncHandler(async (req, res) => {
  const { teamIds, ...d } = req.body;
  const c = await prisma.$transaction(async (tx) => {
    const updated = await tx.incidentCategory.update({ where: { id: req.params.id }, data: d });
    await tx.routingRule.deleteMany({ where: { categoryId: updated.id } });
    if (teamIds.length) await tx.routingRule.createMany({ data: teamIds.map((teamId, i) => ({ categoryId: updated.id, teamId, sortOrder: i })) });
    return updated;
  });
  await audit(req, 'admin.category_update', 'IncidentCategory', c.id, { teamIds });
  ok(res, c);
});

// ---------------- FAQs ----------------
export const faqSchema = z.object({
  questionEn: z.string().trim().min(3).max(300), answerEn: z.string().trim().min(3).max(3000),
  questionAm: optStr(300), answerAm: optStr(3000),
  questionOm: optStr(300), answerOm: optStr(3000),
  questionTi: optStr(300), answerTi: optStr(3000),
  sortOrder: z.number().int().default(0), isActive: z.boolean().default(true),
});
export const listFaqsAdmin = asyncHandler(async (_req, res) => ok(res, await prisma.fAQ.findMany({ orderBy: { sortOrder: 'asc' } })));
export const createFaq = asyncHandler(async (req, res) => {
  const f = await prisma.fAQ.create({ data: req.body });
  await audit(req, 'admin.faq_create', 'FAQ', f.id);
  ok(res, f, undefined, 201);
});
export const updateFaq = asyncHandler(async (req, res) => {
  const f = await prisma.fAQ.update({ where: { id: req.params.id }, data: req.body });
  await audit(req, 'admin.faq_update', 'FAQ', f.id);
  ok(res, f);
});
export const deleteFaq = asyncHandler(async (req, res) => {
  await prisma.fAQ.delete({ where: { id: req.params.id } });
  await audit(req, 'admin.faq_delete', 'FAQ', req.params.id);
  ok(res, { deleted: true });
});

// ---------------- Languages ----------------
export const languageSchema = z.object({ isActive: z.boolean() });
export const listLanguages = asyncHandler(async (_req, res) => ok(res, await prisma.supportedLanguage.findMany({ orderBy: { code: 'asc' } })));
export const updateLanguage = asyncHandler(async (req, res) => {
  if (req.params.code === 'en' && req.body.isActive === false) throw new ApiError(409, 'English is the fallback language and cannot be disabled.', 'CONFLICT');
  if (!LANGS.includes(req.params.code)) throw new ApiError(404, 'Unknown language', 'NOT_FOUND');
  const l = await prisma.supportedLanguage.update({ where: { code: req.params.code }, data: req.body });
  await audit(req, 'admin.language_update', 'SupportedLanguage', l.code, req.body);
  ok(res, l);
});

// ---------------- Audit log ----------------
export const auditSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  entity: z.string().max(40).optional(),
  entityId: z.string().max(60).optional(),
});
export const listAudit = asyncHandler(async (req, res) => {
  const { page, limit, entity, entityId } = req.query;
  const where = { ...(entity ? { entity } : {}), ...(entityId ? { entityId } : {}) };
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit, include: { user: { select: { name: true, role: true } } } }),
  ]);
  ok(res, rows, { page, limit, total, pages: Math.ceil(total / limit) });
});
