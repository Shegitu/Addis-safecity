// Single source of truth for status / priority / role / assignment colours.
// Category colours come from the database (admin-configurable).
export const STATUS_COLORS = {
  SUBMITTED: '#64748B',
  UNDER_VERIFICATION: '#D97706',
  VERIFIED: '#0D9488',
  ASSIGNED: '#2563EB',
  RESPONDING: '#4F46E5',
  RESOLVED: '#16A34A',
  REJECTED: '#6B7280',
  UNABLE_TO_RESOLVE: '#EA580C',
  REOPENED: '#9333EA',
  CANCELLED: '#94A3B8',
};

export const ASSIGNMENT_COLORS = {
  PENDING: '#D97706', ACCEPTED: '#2563EB', DECLINED: '#6B7280', RESPONDING: '#4F46E5',
  ON_HOLD: '#CA8A04', RESOLVED: '#16A34A', UNABLE_TO_RESOLVE: '#EA580C', CANCELLED: '#94A3B8',
};

export const PRIORITY_COLORS = { CRITICAL: '#DC2626', HIGH: '#EA580C', MEDIUM: '#D97706', LOW: '#0284C7' };

export const ROLE_COLORS = { RESIDENT: '#0D9488', ADMIN: '#1E40AF', TEAM: '#C2410C', AUTHORITY: '#6D28D9' };

export const STATUSES = Object.keys(STATUS_COLORS);
export const PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const OPEN_STATUSES = ['SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED', 'ASSIGNED', 'RESPONDING', 'UNABLE_TO_RESOLVE', 'REOPENED'];

// Addis Ababa
export const ADDIS_CENTER = [9.0192, 38.7525];
export const ADDIS_BOUNDS = [[8.78, 38.55], [9.15, 38.95]];
export const SUBCITIES = ['Addis Ketema', 'Akaky Kaliti', 'Arada', 'Bole', 'Gulele', 'Kirkos', 'Kolfe Keranio', 'Lideta', 'Nifas Silk-Lafto', 'Yeka', 'Lemi Kura'];
