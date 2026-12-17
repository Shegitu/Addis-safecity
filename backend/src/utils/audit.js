import { prisma } from '../config/db.js';

// Never throws: audit logging must not break the request that triggered it.
export async function audit(req, action, entity = null, entityId = null, meta = null) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: req?.user?.id ?? null,
        action,
        entity,
        entityId,
        meta: meta ?? undefined,
        ip: req?.ip ?? null,
      },
    });
  } catch (err) {
    console.error('audit log failed:', err.message);
  }
}
