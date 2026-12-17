import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter, reportLimiter, chatLimiter } from '../middleware/rateLimit.js';
import { uploadReportFiles, uploadEvidenceFiles } from '../middleware/upload.js';
import { userFromToken, COOKIE_NAME } from '../middleware/auth.js';
import { z } from 'zod';
import * as auth from '../controllers/auth.controller.js';
import * as inc from '../controllers/incident.controller.js';
import * as asg from '../controllers/assignment.controller.js';
import * as admin from '../controllers/admin.controller.js';
import * as an from '../controllers/analytics.controller.js';
import * as misc from '../controllers/misc.controller.js';

const r = Router();
const uuidParam = z.object({ id: z.string().uuid() });
const STAFF = ['ADMIN'];

// Optional auth for the chatbot (works for visitors too)
const optionalAuth = async (req, _res, next) => {
  try { req.user = (await userFromToken(req.cookies?.[COOKIE_NAME])) || undefined; } catch { /* anonymous */ }
  next();
};

// ---- Public ----
r.get('/health', misc.health);
r.get('/public/config', misc.config);
r.get('/public/categories', misc.categories);
r.get('/public/faqs', misc.faqs);
r.post('/chat', chatLimiter, optionalAuth, validate({ body: misc.chatSchema }), misc.chatHandler);

// ---- Auth ----
r.post('/auth/register', authLimiter, validate({ body: auth.registerSchema }), auth.register);
r.post('/auth/login', authLimiter, validate({ body: auth.loginSchema }), auth.login);
r.post('/auth/logout', auth.logout);
r.get('/auth/me', authenticate, auth.me);
r.patch('/auth/me', authenticate, validate({ body: auth.profileSchema }), auth.updateProfile);
r.put('/auth/preferences', authenticate, validate({ body: auth.prefsSchema }), auth.updatePreferences);
r.post('/auth/change-password', authenticate, authLimiter, validate({ body: auth.passwordSchema }), auth.changePassword);
r.delete('/auth/me', authenticate, auth.deleteAccount);

// ---- Incidents ----
r.get('/incidents', authenticate, validate({ query: inc.listSchema }), inc.list);
r.get('/incidents/map', authenticate, validate({ query: inc.listSchema.partial().omit({ page: true, limit: true }) }), inc.mapData);
r.post('/incidents', authenticate, authorize('RESIDENT'), reportLimiter, ...uploadReportFiles, validate({ body: inc.createSchema }), inc.create);
r.post('/incidents/duplicates', authenticate, authorize('RESIDENT', 'ADMIN'), validate({ body: inc.duplicatesSchema }), inc.duplicates);
r.post('/incidents/suggest-category', authenticate, authorize('RESIDENT', 'ADMIN'), validate({ body: inc.suggestSchema }), inc.suggest);
r.get('/incidents/:id', authenticate, validate({ params: uuidParam }), inc.get);
r.post('/incidents/:id/cancel', authenticate, authorize('RESIDENT'), validate({ params: uuidParam, body: z.object({ reason: z.string().max(500).optional() }) }), inc.cancel);
r.post('/incidents/:id/notes', authenticate, validate({ params: uuidParam, body: inc.noteSchema }), inc.addNote);
r.post('/incidents/:id/status', authenticate, authorize(...STAFF), validate({ params: uuidParam, body: inc.statusSchema }), inc.changeStatus);
r.patch('/incidents/:id/classification', authenticate, authorize(...STAFF), validate({ params: uuidParam, body: inc.updatePrioritySchema }), inc.updateClassification);
r.post('/incidents/:id/request-info', authenticate, authorize(...STAFF), validate({ params: uuidParam, body: inc.requestInfoSchema }), inc.requestInfo);
r.post('/incidents/:id/assign', authenticate, authorize(...STAFF), validate({ params: uuidParam, body: inc.assignSchema }), inc.assign);
r.delete('/incidents/:id/assignments/:assignmentId', authenticate, authorize(...STAFF), validate({ params: z.object({ id: z.string().uuid(), assignmentId: z.string().uuid() }) }), inc.unassign);
r.post('/incidents/:id/duplicate-of', authenticate, authorize(...STAFF), validate({ params: uuidParam, body: inc.markDuplicateSchema }), inc.markDuplicate);

// ---- Response team ----
r.get('/assignments', authenticate, authorize('TEAM'), validate({ query: z.object({ tab: z.enum(['new', 'accepted', 'active', 'completed', 'all']).default('all') }) }), asg.listMine);
r.post('/assignments/:id/respond', authenticate, authorize('TEAM'), validate({ params: uuidParam, body: asg.respondSchema }), asg.respond);
r.post('/assignments/:id/progress', authenticate, authorize('TEAM'), ...uploadEvidenceFiles, validate({ params: uuidParam, body: asg.progressSchema }), asg.progress);

// ---- Notifications ----
r.get('/notifications', authenticate, misc.listNotifications);
r.post('/notifications/read-all', authenticate, misc.markAllRead);
r.post('/notifications/push-subscription', authenticate, validate({ body: misc.pushSubSchema }), misc.subscribePush);
r.post('/notifications/:id/read', authenticate, validate({ params: uuidParam }), misc.markRead);

// ---- Media ----
r.get('/media/:id', authenticate, validate({ params: uuidParam }), misc.streamMedia);

// ---- Analytics (admin + city authority) ----
const analyticsRoles = authorize('ADMIN', 'AUTHORITY');
r.get('/analytics/summary', authenticate, analyticsRoles, validate({ query: an.filterSchema }), an.summary);
r.get('/analytics/breakdown', authenticate, analyticsRoles, validate({ query: an.filterSchema }), an.breakdown);
r.get('/analytics/export', authenticate, analyticsRoles, validate({ query: an.filterSchema }), an.exportCsv);

// ---- Admin ----
const adminOnly = [authenticate, authorize('ADMIN')];
r.get('/admin/users', ...adminOnly, validate({ query: admin.userListSchema }), admin.listUsers);
r.post('/admin/users', ...adminOnly, validate({ body: admin.createUserSchema }), admin.createUser);
r.patch('/admin/users/:id', ...adminOnly, validate({ params: uuidParam, body: admin.updateUserSchema }), admin.updateUser);
r.get('/admin/teams', authenticate, authorize('ADMIN', 'AUTHORITY'), admin.listTeams);
r.post('/admin/teams', ...adminOnly, validate({ body: admin.teamSchema }), admin.createTeam);
r.patch('/admin/teams/:id', ...adminOnly, validate({ params: uuidParam, body: admin.teamSchema.partial() }), admin.updateTeam);
r.get('/admin/categories', ...adminOnly, admin.listCategoriesAdmin);
r.post('/admin/categories', ...adminOnly, validate({ body: admin.categorySchema }), admin.createCategory);
r.put('/admin/categories/:id', ...adminOnly, validate({ params: uuidParam, body: admin.categorySchema }), admin.updateCategory);
r.get('/admin/faqs', ...adminOnly, admin.listFaqsAdmin);
r.post('/admin/faqs', ...adminOnly, validate({ body: admin.faqSchema }), admin.createFaq);
r.put('/admin/faqs/:id', ...adminOnly, validate({ params: uuidParam, body: admin.faqSchema }), admin.updateFaq);
r.delete('/admin/faqs/:id', ...adminOnly, validate({ params: uuidParam }), admin.deleteFaq);
r.get('/admin/languages', ...adminOnly, admin.listLanguages);
r.patch('/admin/languages/:code', ...adminOnly, validate({ params: z.object({ code: z.string().max(5) }), body: admin.languageSchema }), admin.updateLanguage);
r.get('/admin/audit', ...adminOnly, validate({ query: admin.auditSchema }), admin.listAudit);

export default r;
