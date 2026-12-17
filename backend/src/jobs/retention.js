import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { uploadRoot } from '../middleware/upload.js';

// Privacy retention: closed incidents older than RETENTION_DAYS are anonymised
// (reporter unlinked, location blurred, media deleted). Chat history is purged on the same schedule.
export async function runRetention() {
  if (env.RETENTION_DAYS <= 0) return;
  const cutoff = new Date(Date.now() - env.RETENTION_DAYS * 86_400_000);
  const old = await prisma.incident.findMany({
    where: { status: { in: ['RESOLVED', 'REJECTED', 'CANCELLED'] }, updatedAt: { lt: cutoff }, anonymizedAt: null },
    select: { id: true, latitude: true, longitude: true, media: { select: { id: true, storageKey: true } } },
    take: 200,
  });
  for (const inc of old) {
    for (const m of inc.media) await fs.unlink(path.join(uploadRoot, m.storageKey)).catch(() => {});
    await prisma.incidentMedia.deleteMany({ where: { incidentId: inc.id } });
    await prisma.incident.update({
      where: { id: inc.id },
      data: {
        reporterId: null,
        address: null,
        latitude: Math.round(inc.latitude * 100) / 100,
        longitude: Math.round(inc.longitude * 100) / 100,
        anonymizedAt: new Date(),
      },
    });
  }
  await prisma.chatMessage.deleteMany({ where: { createdAt: { lt: cutoff } } });
  if (old.length) console.log(`Retention: anonymised ${old.length} incident(s)`);
}

export function scheduleRetention() {
  if (env.RETENTION_DAYS <= 0) return;
  runRetention().catch((e) => console.error('retention failed:', e.message));
  setInterval(() => runRetention().catch((e) => console.error('retention failed:', e.message)), 24 * 3600 * 1000).unref();
}
