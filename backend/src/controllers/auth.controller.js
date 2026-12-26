import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { ApiError, asyncHandler, ok, normalizePhone } from '../utils/helpers.js';
import { audit } from '../utils/audit.js';
import { COOKIE_NAME, cookieOptions, signToken } from '../middleware/auth.js';

const LANGS = ['en', 'am', 'om', 'ti'];
const password = z.string().min(8, 'At least 8 characters').max(100)
  .regex(/[A-Za-z]/, 'Must contain a letter').regex(/\d/, 'Must contain a number');

// Phone is mandatory and unique; stored in one canonical format
const phoneField = z.string().trim()
  .transform(normalizePhone)
  .refine((v) => /^\+?\d{7,15}$/.test(v), 'Invalid phone number');

// Email is optional
const optionalEmail = z.string().trim().toLowerCase().email().max(120).optional()
  .or(z.literal('').transform(() => undefined));

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: optionalEmail,
  phone: phoneField,
  password,
  language: z.enum(LANGS).default('en'),
});

export const loginSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(3).max(120), // email or phone
  password: z.string().min(1).max(100),
});

export const prefsSchema = z.object({
  language: z.enum(LANGS).optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  highContrast: z.boolean().optional(),
  fontScale: z.number().int().min(80).max(200).optional(),
  emailNotifications: z.boolean().optional(),
  smsNotifications: z.boolean().optional(),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: phoneField.optional(),
});

export const passwordSchema = z.object({ currentPassword: z.string().min(1), newPassword: password });

const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role,
  teamIds: u.teamIds ?? u.teamMemberships?.map((m) => m.teamId) ?? [],
  preference: u.preference ?? null,
});

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

export const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password: pw, language } = req.body;
  if (await prisma.user.findUnique({ where: { phone } })) {
    throw new ApiError(409, 'An account with this phone number already exists', 'CONFLICT');
  }
  if (email && (await prisma.user.findUnique({ where: { email } }))) {
    throw new ApiError(409, 'An account with this email already exists', 'CONFLICT');
  }
  const user = await prisma.user.create({
    data: { name, email, phone, passwordHash: await bcrypt.hash(pw, 12), role: 'RESIDENT', preference: { create: { language } } },
    include: { preference: true },
  });
  res.cookie(COOKIE_NAME, signToken(user), cookieOptions());
  req.user = user;
  await audit(req, 'auth.register', 'User', user.id);
  ok(res, publicUser(user), undefined, 201);
});

export const login = asyncHandler(async (req, res) => {
  const { identifier, password: pw } = req.body;
  const where = identifier.includes('@')
    ? { email: identifier }
    : { phone: normalizePhone(identifier) };
  const user = await prisma.user.findUnique({
    where,
    include: { preference: true, teamMemberships: { select: { teamId: true } } },
  });
  const generic = new ApiError(401, 'Incorrect email/phone or password', 'BAD_CREDENTIALS');

  if (!user || user.deletedAt) { await bcrypt.compare(pw, DUMMY_HASH); throw generic; }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new ApiError(423, 'Too many failed attempts. Try again in a few minutes.', 'LOCKED');
  }
  const valid = await bcrypt.compare(pw, user.passwordHash);
  if (!valid) {
    const failed = user.failedLogins + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: failed, ...(failed >= 5 ? { lockedUntil: new Date(Date.now() + 15 * 60_000), failedLogins: 0 } : {}) },
    });
    throw generic;
  }
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated', 'DEACTIVATED');

  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  res.cookie(COOKIE_NAME, signToken(user), cookieOptions());
  req.user = user;
  await audit(req, 'auth.login', 'User', user.id);
  ok(res, publicUser(user));
});

export const logout = asyncHandler(async (_req, res) => {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  ok(res, { loggedOut: true });
});

export const me = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { preference: true, teamMemberships: { select: { teamId: true, team: { select: { id: true, name: true, type: true } } } } },
  });
  ok(res, { ...publicUser(user), teams: user.teamMemberships.map((m) => m.team) });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const pref = await prisma.userPreference.upsert({
    where: { userId: req.user.id },
    update: req.body,
    create: { userId: req.user.id, ...req.body },
  });
  ok(res, pref);
});

export const updateProfile = asyncHandler(async (req, res) => {
  const u = await prisma.user.update({ where: { id: req.user.id }, data: req.body });
  ok(res, { id: u.id, name: u.name, phone: u.phone });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
    throw new ApiError(400, 'Current password is incorrect', 'BAD_CREDENTIALS');
  }
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(req.body.newPassword, 12) } });
  await audit(req, 'auth.password_changed', 'User', user.id);
  ok(res, { changed: true });
});

// Right to erasure: personal data removed, incident records kept but unlinked from the person
export const deleteAccount = asyncHandler(async (req, res) => {
  if (req.user.role !== 'RESIDENT') throw new ApiError(403, 'Staff accounts are removed by an administrator', 'FORBIDDEN');
  const id = req.user.id;
  await prisma.$transaction([
    prisma.incident.updateMany({ where: { reporterId: id }, data: { reporterId: null } }),
    prisma.pushSubscription.deleteMany({ where: { userId: id } }),
    prisma.notification.deleteMany({ where: { userId: id } }),
    prisma.user.update({
      where: { id },
      data: {
        name: 'Deleted user', email: null, phone: null, isActive: false, deletedAt: new Date(),
        passwordHash: await bcrypt.hash(crypto.randomUUID(), 10),
      },
    }),
  ]);
  await audit(req, 'auth.account_deleted', 'User', id);
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  ok(res, { deleted: true });
});