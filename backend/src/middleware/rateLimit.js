import rateLimit from 'express-rate-limit';

const base = { standardHeaders: true, legacyHeaders: false };
const msg = (m) => ({ success: false, error: { code: 'RATE_LIMITED', message: m } });

export const apiLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 300, message: msg('Too many requests, please slow down.') });
export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60_000, limit: 30, message: msg('Too many attempts. Try again later.') });
export const reportLimiter = rateLimit({ ...base, windowMs: 60 * 60_000, limit: 20, message: msg('Report limit reached. Try again later.') });
export const chatLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 20, message: msg('Too many chat messages. Please wait a moment.') });
