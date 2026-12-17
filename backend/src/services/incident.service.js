import { prisma } from '../config/db.js';
import { ApiError, roundCoord, haversineMeters } from '../utils/helpers.js';

export const TRANSITIONS = {
  SUBMITTED: ['UNDER_VERIFICATION', 'VERIFIED', 'REJECTED', 'CANCELLED'],
  UNDER_VERIFICATION: ['VERIFIED', 'REJECTED', 'CANCELLED'],
  VERIFIED: ['ASSIGNED', 'REJECTED', 'CANCELLED'],
  ASSIGNED: ['RESPONDING', 'RESOLVED', 'UNABLE_TO_RESOLVE', 'VERIFIED', 'CANCELLED'],
  RESPONDING: ['RESOLVED', 'UNABLE_TO_RESOLVE', 'VERIFIED', 'ASSIGNED'],
  UNABLE_TO_RESOLVE: ['ASSIGNED', 'REOPENED', 'REJECTED'],
  RESOLVED: ['REOPENED'],
  REJECTED: ['REOPENED'],
  CANCELLED: [],
  REOPENED: ['UNDER_VERIFICATION', 'VERIFIED', 'ASSIGNED', 'REJECTED', 'CANCELLED'],
};

export const CLOSED_STATUSES = ['RESOLVED', 'REJECTED', 'CANCELLED'];
export const OPEN_STATUSES = ['SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED', 'ASSIGNED', 'RESPONDING', 'UNABLE_TO_RESOLVE', 'REOPENED'];
// Statuses visible on the resident-facing community map
export const PUBLIC_MAP_STATUSES = ['VERIFIED', 'ASSIGNED', 'RESPONDING', 'RESOLVED'];

export const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);

/**
 * Validates and applies a status change inside a transaction and writes the audit history row.
 * Returns { incident, from, to, changed }.
 */
export async function applyStatusChange({ incidentId, to, userId, note, tx = prisma, allowSame = false }) {
  const current = await tx.incident.findUnique({ where: { id: incidentId } });
  if (!current) throw new ApiError(404, 'Incident not found', 'NOT_FOUND');
  const from = current.status;

  if (from === to) {
    if (allowSame && note) {
      await tx.incidentStatusHistory.create({ data: { incidentId, fromStatus: from, toStatus: to, changedById: userId, note } });
    }
    return { incident: current, from, to, changed: false };
  }
  if (!canTransition(from, to)) {
    throw new ApiError(409, `Cannot change status from ${from} to ${to}`, 'INVALID_TRANSITION');
  }

  const data = { status: to };
  const now = new Date();
  if (to === 'VERIFIED' && !current.verifiedAt) data.verifiedAt = now;
  if (to === 'RESPONDING' && !current.firstResponseAt) data.firstResponseAt = now;
  if (to === 'RESOLVED') data.resolvedAt = now;
  if (to === 'REOPENED') data.resolvedAt = null;

  const incident = await tx.incident.update({ where: { id: incidentId }, data });
  await tx.incidentStatusHistory.create({ data: { incidentId, fromStatus: from, toStatus: to, changedById: userId, note: note || null } });
  return { incident, from, to, changed: true };
}

export function canAccessIncident(user, incident) {
  if (!user) return false;
  if (user.role === 'ADMIN' || user.role === 'AUTHORITY') return true;
  if (user.role === 'RESIDENT') return incident.reporterId === user.id;
  if (user.role === 'TEAM') return (incident.assignments || []).some((a) => user.teamIds?.includes(a.teamId));
  return false;
}

// Only administrators, the reporter and assigned teams may see media (authority gets aggregate data only)
export function canViewMedia(user, incident, media, note) {
  if (user.role === 'AUTHORITY') return false;
  if (!canAccessIncident(user, incident)) return false;
  if (user.role === 'RESIDENT' && media.origin === 'EVIDENCE') return Boolean(note?.isPublic);
  return true;
}

const roleLabel = { ADMIN: 'ADMIN', TEAM: 'TEAM', AUTHORITY: 'AUTHORITY', RESIDENT: 'RESIDENT' };

export function serializeIncident(incident, user) {
  const isOwner = incident.reporterId === user.id;
  const staffDetail = user.role === 'ADMIN';
  const out = {
    id: incident.id,
    referenceCode: incident.referenceCode,
    title: incident.title,
    description: incident.description,
    status: incident.status,
    priority: incident.priority,
    category: incident.category,
    latitude: incident.latitude,
    longitude: incident.longitude,
    locationSource: incident.locationSource,
    address: incident.address,
    neighborhood: incident.neighborhood,
    occurredAt: incident.occurredAt,
    createdAt: incident.createdAt,
    updatedAt: incident.updatedAt,
    verifiedAt: incident.verifiedAt,
    firstResponseAt: incident.firstResponseAt,
    resolvedAt: incident.resolvedAt,
    anonymous: incident.anonymous,
    language: incident.language,
    isDemo: incident.isDemo,
    duplicateOfId: incident.duplicateOfId,
  };

  if (incident.reporter !== undefined) {
    if (staffDetail && incident.reporter) {
      out.reporter = { id: incident.reporter.id, name: incident.reporter.name, email: incident.reporter.email, phone: incident.reporter.phone };
    } else if (user.role === 'TEAM' && incident.reporter && !incident.anonymous) {
      out.reporter = { name: incident.reporter.name }; // first name only context for responders, no contact data
    } else if (isOwner) {
      out.reporter = { id: user.id, name: user.name };
    } else {
      out.reporter = null;
    }
  }

  if (incident.media) {
    const noteMap = new Map((incident.notes || []).map((n) => [n.id, n]));
    out.media = incident.media
      .filter((m) => canViewMedia(user, incident, m, noteMap.get(m.noteId)))
      .map((m) => ({ id: m.id, kind: m.kind, origin: m.origin, mimeType: m.mimeType, noteId: m.noteId, createdAt: m.createdAt }));
  }

  if (incident.history) {
    out.history = incident.history.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note, // status explanations are shown to the reporter by design
      createdAt: h.createdAt,
      changedBy: h.changedBy
        ? user.role === 'RESIDENT' || user.role === 'AUTHORITY'
          ? { role: roleLabel[h.changedBy.role] }
          : { id: h.changedBy.id, name: h.changedBy.name, role: h.changedBy.role }
        : null,
    }));
  }

  if (incident.assignments) {
    out.assignments = incident.assignments.map((a) => ({
      id: a.id,
      status: a.status,
      team: a.team ? { id: a.team.id, name: a.team.name, type: a.team.type } : { id: a.teamId },
      declineReason: user.role === 'RESIDENT' ? undefined : a.declineReason,
      createdAt: a.createdAt,
      respondedAt: a.respondedAt,
      completedAt: a.completedAt,
    }));
  }

  if (incident.notes) {
    out.notes = incident.notes
      .filter((n) => user.role !== 'RESIDENT' || n.isPublic)
      .map((n) => ({
        id: n.id,
        body: n.body,
        isPublic: n.isPublic,
        authorRole: n.authorRole,
        authorName: user.role === 'RESIDENT' && n.authorRole !== 'RESIDENT' ? null : n.author?.name ?? null,
        teamId: n.teamId,
        createdAt: n.createdAt,
      }));
  }
  return out;
}

export const incidentInclude = {
  category: true,
  reporter: { select: { id: true, name: true, email: true, phone: true } },
  media: { orderBy: { createdAt: 'asc' } },
  history: { orderBy: { createdAt: 'asc' }, include: { changedBy: { select: { id: true, name: true, role: true } } } },
  assignments: { orderBy: { createdAt: 'asc' }, include: { team: true } },
  notes: { orderBy: { createdAt: 'asc' }, include: { author: { select: { name: true } } } },
};

// Map-safe serialisation: exact coordinates only for people allowed to see them
export function serializeForMap(incident, user) {
  const exact = ['ADMIN', 'AUTHORITY', 'TEAM'].includes(user.role) || incident.reporterId === user.id;
  return {
    id: incident.id,
    referenceCode: incident.referenceCode,
    title: user.role === 'RESIDENT' && incident.reporterId !== user.id ? incident.category?.nameEn : incident.title,
    status: incident.status,
    priority: incident.priority,
    category: incident.category,
    latitude: exact ? incident.latitude : roundCoord(incident.latitude),
    longitude: exact ? incident.longitude : roundCoord(incident.longitude),
    approximate: !exact,
    neighborhood: incident.neighborhood,
    createdAt: incident.createdAt,
    isDemo: incident.isDemo,
  };
}

// ---- Routing: which teams should handle a category (admin-configurable) ----
export async function suggestedTeams(categoryId) {
  const rules = await prisma.routingRule.findMany({
    where: { categoryId, team: { isActive: true } },
    orderBy: { sortOrder: 'asc' },
    include: { team: true },
  });
  return rules.map((r) => r.team);
}

// ---- Duplicate detection: same category, nearby, recent, still open ----
export async function findDuplicates({ latitude, longitude, categoryId, radiusM = 200, hours = 48 }) {
  const dLat = radiusM / 111_000;
  const dLng = radiusM / (111_000 * Math.cos((latitude * Math.PI) / 180));
  const since = new Date(Date.now() - hours * 3600 * 1000);
  const candidates = await prisma.incident.findMany({
    where: {
      categoryId,
      createdAt: { gte: since },
      status: { in: OPEN_STATUSES },
      latitude: { gte: latitude - dLat, lte: latitude + dLat },
      longitude: { gte: longitude - dLng, lte: longitude + dLng },
    },
    select: { id: true, referenceCode: true, status: true, latitude: true, longitude: true, createdAt: true, category: { select: { key: true, nameEn: true, nameAm: true, nameOm: true, nameTi: true } } },
    take: 20,
  });
  return candidates
    .map((c) => ({ ...c, distanceM: Math.round(haversineMeters(latitude, longitude, c.latitude, c.longitude)) }))
    .filter((c) => c.distanceM <= radiusM)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, 5)
    // never expose exact coordinates of other people's reports
    .map(({ latitude: _la, longitude: _lo, ...rest }) => rest);
}
