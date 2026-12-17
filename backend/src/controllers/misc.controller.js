import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { env, emergencyContacts } from '../config/env.js';
import { ApiError, asyncHandler, ok } from '../utils/helpers.js';
import { uploadRoot } from '../middleware/upload.js';
import { canViewMedia } from '../services/incident.service.js';
import { chat, aiEnabled, saveChat } from '../services/chatbot.service.js';
import { vapidPublicKey } from '../services/notification.service.js';

// ---------- Public ----------
export const config = asyncHandler(async (_req, res) => {
  const languages = await prisma.supportedLanguage.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } });
  ok(res, { languages, emergencyContacts: emergencyContacts(), aiChatbot: aiEnabled(), pushPublicKey: vapidPublicKey(), maxUploadMB: { image: env.MAX_IMAGE_MB, video: env.MAX_VIDEO_MB, audio: env.MAX_AUDIO_MB } });
});
export const categories = asyncHandler(async (_req, res) => ok(res, await prisma.incidentCategory.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } })));
export const faqs = asyncHandler(async (_req, res) => ok(res, await prisma.fAQ.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } })));
export const health = asyncHandler(async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  ok(res, { status: 'ok', time: new Date().toISOString() });
});

// ---------- Notifications ----------
export const listNotifications = asyncHandler(async (req, res) => {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 50, include: { incident: { select: { referenceCode: true } } } }),
    prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
  ]);
  ok(res, items, { unread });
});
export const markRead = asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user.id, readAt: null }, data: { readAt: new Date() } });
  ok(res, { read: true });
});
export const markAllRead = asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null }, data: { readAt: new Date() } });
  ok(res, { read: true });
});
export const pushSubSchema = z.object({ endpoint: z.string().url().max(600), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) });
export const subscribePush = asyncHandler(async (req, res) => {
  const { endpoint, keys } = req.body;
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: { userId: req.user.id, p256dh: keys.p256dh, auth: keys.auth },
    create: { userId: req.user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth },
  });
  ok(res, { subscribed: true }, undefined, 201);
});

// ---------- Chatbot ----------
export const chatSchema = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(1000) })).min(1).max(20)
    .refine((m) => m[m.length - 1].role === 'user', 'Last message must be from the user'),
  language: z.enum(['en', 'am', 'om', 'ti']).default('en'),
  sessionId: z.string().max(64).optional(),
});
export const chatHandler = asyncHandler(async (req, res) => {
  const { messages, language, sessionId = 'anon' } = req.body;
  const result = await chat({ messages, language });
  await saveChat({ userId: req.user?.id ?? null, sessionId, language, role: 'user', content: messages.at(-1).content });
  await saveChat({ userId: req.user?.id ?? null, sessionId, language, role: 'assistant', content: result.reply });
  ok(res, result);
});

// ---------- Secure media streaming ----------
export const streamMedia = asyncHandler(async (req, res) => {
  const media = await prisma.incidentMedia.findUnique({
    where: { id: req.params.id },
    include: { note: true, incident: { include: { assignments: { select: { teamId: true } } } } },
  });
  if (!media || !canViewMedia(req.user, media.incident, media, media.note)) throw new ApiError(404, 'File not found', 'NOT_FOUND');
  const abs = path.resolve(uploadRoot, media.storageKey);
  if (!abs.startsWith(uploadRoot + path.sep) || !fs.existsSync(abs)) throw new ApiError(404, 'File not found', 'NOT_FOUND');
  res.setHeader('Content-Type', media.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader('Content-Disposition', 'inline');
  res.sendFile(abs);
});
