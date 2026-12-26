import crypto from 'node:crypto';

export class ApiError extends Error {
  constructor(status, message, code = 'ERROR', details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Consistent API envelope: { success, data, meta }
export const ok = (res, data = null, meta, status = 200) =>
  res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function referenceCode(date = new Date()) {
  const d = date.toISOString().slice(0, 10).replace(/-/g, '');
  let s = '';
  const bytes = crypto.randomBytes(5);
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return `ASC-${d}-${s}`;
}

export function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ~110 m precision at 3 decimals: used for public map to protect exact locations
export const roundCoord = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

// CSV with spreadsheet formula-injection protection
export function toCsv(rows, columns) {
  const esc = (v) => {
    if (v === null || v === undefined) return '';
    let s = v instanceof Date ? v.toISOString() : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = columns.map((c) => esc(c.header)).join(',');
  const body = rows.map((r) => columns.map((c) => esc(c.value(r))).join(',')).join('\n');
  return `\uFEFF${head}\n${body}\n`;
}

export const num = (v) => (v === null || v === undefined ? null : Number(v));
// Canonical phone format so the same number always compares equal (and can be unique).
// "0912 345 678" / "251912345678" / "+251 91 234 5678"  ->  "+251912345678"
export function normalizePhone(input) {
  let p = String(input ?? '').replace(/[\s-]/g, '');
  if (/^0[79]\d{8}$/.test(p)) p = `+251${p.slice(1)}`;
  else if (/^251[79]\d{8}$/.test(p)) p = `+${p}`;
  return p;
}