import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db.js';
import { asyncHandler, ok, num, toCsv } from '../utils/helpers.js';
import { audit } from '../utils/audit.js';

export const filterSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  categoryId: z.string().uuid().optional(),
  status: z.enum(['SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED', 'ASSIGNED', 'RESPONDING', 'RESOLVED', 'REJECTED', 'UNABLE_TO_RESOLVE', 'REOPENED', 'CANCELLED']).optional(),
  neighborhood: z.string().max(80).optional(),
  interval: z.enum(['day', 'week', 'month']).default('day'),
});

function sqlWhere(f) {
  const parts = [Prisma.sql`TRUE`];
  if (f.from) parts.push(Prisma.sql`i."createdAt" >= ${f.from}`);
  if (f.to) parts.push(Prisma.sql`i."createdAt" < ${new Date(f.to.getTime() + 86_400_000)}`);
  if (f.categoryId) parts.push(Prisma.sql`i."categoryId" = ${f.categoryId}`);
  if (f.status) parts.push(Prisma.sql`i."status"::text = ${f.status}`);
  if (f.neighborhood) parts.push(Prisma.sql`LOWER(i."neighborhood") = LOWER(${f.neighborhood})`);
  return Prisma.join(parts, ' AND ');
}

function prismaWhere(f) {
  const w = {};
  if (f.from || f.to) {
    w.createdAt = {};
    if (f.from) w.createdAt.gte = f.from;
    if (f.to) w.createdAt.lt = new Date(f.to.getTime() + 86_400_000);
  }
  if (f.categoryId) w.categoryId = f.categoryId;
  if (f.status) w.status = f.status;
  if (f.neighborhood) w.neighborhood = { equals: f.neighborhood, mode: 'insensitive' };
  return w;
}

export const summary = asyncHandler(async (req, res) => {
  const f = req.query;
  const W = sqlWhere(f);
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);

  const [byStatus, times, newToday, activeAssignments, respondingTeams] = await Promise.all([
    prisma.incident.groupBy({ by: ['status'], where: prismaWhere(f), _count: true }),
    prisma.$queryRaw`
      SELECT
        AVG(EXTRACT(EPOCH FROM (i."verifiedAt" - i."createdAt")) / 60)::float8 AS "avgVerifyMin",
        AVG(EXTRACT(EPOCH FROM (i."firstResponseAt" - i."createdAt")) / 60)::float8 AS "avgResponseMin",
        AVG(EXTRACT(EPOCH FROM (i."resolvedAt" - i."createdAt")) / 60)::float8 AS "avgResolutionMin"
      FROM "Incident" i WHERE ${W}`,
    prisma.incident.count({ where: { createdAt: { gte: startOfDay } } }),
    prisma.incidentAssignment.count({ where: { status: { in: ['PENDING', 'ACCEPTED', 'RESPONDING', 'ON_HOLD'] } } }),
    prisma.incidentAssignment.findMany({ where: { status: 'RESPONDING' }, distinct: ['teamId'], select: { teamId: true } }),
  ]);
  const s = Object.fromEntries(byStatus.map((x) => [x.status, x._count]));
  const total = byStatus.reduce((a, x) => a + x._count, 0);
  const closedDenominator = total - (s.CANCELLED || 0) - (s.REJECTED || 0);
  ok(res, {
    total,
    byStatus: s,
    newToday,
    awaitingVerification: (s.SUBMITTED || 0) + (s.UNDER_VERIFICATION || 0),
    activeAssignments,
    respondingTeams: respondingTeams.length,
    resolved: s.RESOLVED || 0,
    resolvedPct: closedDenominator > 0 ? Math.round(((s.RESOLVED || 0) / closedDenominator) * 1000) / 10 : null,
    avgVerifyMin: num(times[0]?.avgVerifyMin),
    avgResponseMin: num(times[0]?.avgResponseMin),
    avgResolutionMin: num(times[0]?.avgResolutionMin),
  });
});

export const breakdown = asyncHandler(async (req, res) => {
  const f = req.query;
  const W = sqlWhere(f);
  const [byCategory, byNeighborhood, trend, hotspots, teamPerformance, recent] = await Promise.all([
    prisma.$queryRaw`
      SELECT c."id", c."key", c."nameEn", c."nameAm", c."nameOm", c."nameTi", c."color", COUNT(i."id")::int AS count
      FROM "IncidentCategory" c LEFT JOIN "Incident" i ON i."categoryId" = c."id" AND ${W}
      GROUP BY c."id" ORDER BY count DESC, c."sortOrder"`,
    prisma.$queryRaw`
      SELECT COALESCE(i."neighborhood", 'Unknown') AS name, COUNT(*)::int AS count
      FROM "Incident" i WHERE ${W} GROUP BY 1 ORDER BY count DESC LIMIT 15`,
    prisma.$queryRaw`
      SELECT date_trunc(${f.interval}, i."createdAt") AS bucket, COUNT(*)::int AS count
      FROM "Incident" i WHERE ${W} GROUP BY 1 ORDER BY 1`,
    // Areas with repeated problems: ~1 km grid cells with 2+ reports
    prisma.$queryRaw`
      SELECT ROUND(i."latitude"::numeric, 2)::float8 AS lat, ROUND(i."longitude"::numeric, 2)::float8 AS lng,
             COUNT(*)::int AS count, MODE() WITHIN GROUP (ORDER BY i."neighborhood") AS neighborhood
      FROM "Incident" i WHERE ${W} GROUP BY 1, 2 HAVING COUNT(*) >= 2 ORDER BY count DESC LIMIT 10`,
    prisma.$queryRaw`
      SELECT t."id", t."name", t."type"::text AS type,
        COUNT(a."id")::int AS assigned,
        COUNT(*) FILTER (WHERE a."status" = 'RESOLVED')::int AS resolved,
        COUNT(*) FILTER (WHERE a."status" = 'DECLINED')::int AS declined,
        AVG(EXTRACT(EPOCH FROM (a."respondedAt" - a."createdAt")) / 60) FILTER (WHERE a."respondedAt" IS NOT NULL AND a."status" <> 'DECLINED')::float8 AS "avgAcceptMin",
        AVG(EXTRACT(EPOCH FROM (a."completedAt" - a."createdAt")) / 60) FILTER (WHERE a."status" = 'RESOLVED')::float8 AS "avgResolveMin"
      FROM "ResponseTeam" t
      LEFT JOIN "IncidentAssignment" a ON a."teamId" = t."id"
      LEFT JOIN "Incident" i ON i."id" = a."incidentId" AND ${W}
      WHERE a."id" IS NULL OR i."id" IS NOT NULL
      GROUP BY t."id" ORDER BY assigned DESC`,
    prisma.incidentStatusHistory.findMany({
      orderBy: { createdAt: 'desc' }, take: 15,
      include: { incident: { select: { id: true, referenceCode: true, title: true } }, changedBy: { select: { name: true, role: true } } },
    }),
  ]);
  ok(res, {
    byCategory,
    byNeighborhood,
    trend: trend.map((t) => ({ bucket: t.bucket, count: t.count })),
    hotspots,
    teamPerformance: teamPerformance.map((t) => ({ ...t, avgAcceptMin: num(t.avgAcceptMin), avgResolveMin: num(t.avgResolveMin) })),
    recent: recent.map((h) => ({ id: h.id, createdAt: h.createdAt, toStatus: h.toStatus, note: h.note, incident: h.incident, by: h.changedBy })),
  });
});

// CSV export of incident data (no reporter identity or contact details)
export const exportCsv = asyncHandler(async (req, res) => {
  const rows = await prisma.incident.findMany({
    where: prismaWhere(req.query), orderBy: { createdAt: 'desc' }, take: 20000,
    include: { category: true, assignments: { include: { team: { select: { name: true } } } } },
  });
  const csv = toCsv(rows, [
    { header: 'Reference', value: (r) => r.referenceCode },
    { header: 'Created', value: (r) => r.createdAt },
    { header: 'Category', value: (r) => r.category.nameEn },
    { header: 'Status', value: (r) => r.status },
    { header: 'Priority', value: (r) => r.priority },
    { header: 'Neighborhood', value: (r) => r.neighborhood },
    { header: 'Latitude (approx)', value: (r) => Math.round(r.latitude * 1000) / 1000 },
    { header: 'Longitude (approx)', value: (r) => Math.round(r.longitude * 1000) / 1000 },
    { header: 'Verified at', value: (r) => r.verifiedAt },
    { header: 'First response at', value: (r) => r.firstResponseAt },
    { header: 'Resolved at', value: (r) => r.resolvedAt },
    { header: 'Teams', value: (r) => r.assignments.map((a) => a.team.name).join('; ') },
    { header: 'Sample data', value: (r) => (r.isDemo ? 'yes' : 'no') },
  ]);
  await audit(req, 'analytics.export', 'Incident', null, { rows: rows.length, filters: req.query });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="safecity-incidents-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(csv);
});
