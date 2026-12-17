import webpush from 'web-push';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';

let io = null;
export const setIO = (instance) => { io = instance; };
export const getIO = () => io;

const pushEnabled = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
if (pushEnabled) webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

const mailer = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

// Short generic external messages. Detailed, translated text lives in the app.
// IMPORTANT: wording must not claim that an emergency service has been dispatched.
const EXTERNAL_TEXT = {
  en: 'Addis SafeCity: there is an update on your report. Open the app for details.',
  am: 'አዲስ ሴፍሲቲ፦ በሪፖርትዎ ላይ ማሻሻያ አለ። ዝርዝሩን ለማየት መተግበሪያውን ይክፈቱ።',
  om: 'Addis SafeCity: Gabaasa keessan irratti odeeffannoon haaraan jira. Odeeffannoo guutuuf appii bani.',
  ti: 'ኣዲስ ሴፍሲቲ፦ ኣብ ጸብጻብኩም ሓድሽ ሓበሬታ ኣሎ። ንዝርዝሩ ኣፕሊኬሽን ክፈቱ።',
};

export const emitTo = (rooms, event, payload) => {
  if (!io) return;
  [].concat(rooms).filter(Boolean).forEach((room) => io.to(room).emit(event, payload));
};

async function deliverExternal(notifications) {
  const users = await prisma.user.findMany({
    where: { id: { in: notifications.map((n) => n.userId) } },
    include: { preference: true, pushSubscriptions: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  for (const n of notifications) {
    const u = byId.get(n.userId);
    if (!u) continue;
    const lang = u.preference?.language || 'en';
    const text = EXTERNAL_TEXT[lang] || EXTERNAL_TEXT.en;

    if (pushEnabled) {
      for (const sub of u.pushSubscriptions) {
        webpush
          .sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify({ title: 'Addis SafeCity', body: text, url: n.incidentId ? `/incidents/${n.incidentId}` : '/notifications' }),
          )
          .catch((err) => {
            if ([404, 410].includes(err.statusCode)) prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
          });
      }
    }
    if (mailer && u.preference?.emailNotifications && u.email && !u.email.endsWith('.invalid')) {
      mailer.sendMail({ from: env.SMTP_FROM, to: u.email, subject: 'Addis SafeCity', text }).catch((e) => console.error('email failed:', e.message));
    }
    if (env.SMS_WEBHOOK_URL && u.preference?.smsNotifications && u.phone) {
      fetch(env.SMS_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(env.SMS_WEBHOOK_TOKEN ? { Authorization: `Bearer ${env.SMS_WEBHOOK_TOKEN}` } : {}) },
        body: JSON.stringify({ to: u.phone, message: text }),
      }).catch((e) => console.error('sms failed:', e.message));
    }
  }
}

export async function notify({ userIds, type, params = {}, incidentId = null }) {
  const unique = [...new Set((userIds || []).filter(Boolean))];
  if (!unique.length) return [];
  const created = await prisma.$transaction(
    unique.map((userId) => prisma.notification.create({ data: { userId, type, params, incidentId } })),
  );
  for (const n of created) emitTo(`user:${n.userId}`, 'notification:new', n);
  deliverExternal(created).catch((e) => console.error('external delivery failed:', e.message));
  return created;
}

export async function notifyRole(role, payload) {
  const users = await prisma.user.findMany({ where: { role, isActive: true, deletedAt: null }, select: { id: true } });
  return notify({ ...payload, userIds: users.map((u) => u.id) });
}

export async function notifyTeam(teamId, payload) {
  const members = await prisma.teamMember.findMany({ where: { teamId, user: { isActive: true } }, select: { userId: true } });
  return notify({ ...payload, userIds: members.map((m) => m.userId) });
}

// Lightweight real-time event: clients refetch what they need. No personal data in the payload.
export async function broadcastIncident(incident, event = 'incident:updated') {
  const assignments = await prisma.incidentAssignment.findMany({ where: { incidentId: incident.id }, select: { teamId: true } });
  const rooms = ['role:ADMIN', 'role:AUTHORITY', ...assignments.map((a) => `team:${a.teamId}`)];
  if (incident.reporterId) rooms.push(`user:${incident.reporterId}`);
  emitTo(rooms, event, { id: incident.id, status: incident.status, referenceCode: incident.referenceCode });
}

export const vapidPublicKey = () => (pushEnabled ? env.VAPID_PUBLIC_KEY : null);
