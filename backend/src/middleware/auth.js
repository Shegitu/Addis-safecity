import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';
import { ApiError, asyncHandler } from '../utils/helpers.js';

export const COOKIE_NAME = 'sc_token';

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.COOKIE_SAMESITE === 'none',
    sameSite: env.COOKIE_SAMESITE,
    maxAge: env.SESSION_HOURS * 3600 * 1000,
    path: '/',
  };
}

export const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: `${env.SESSION_HOURS}h` });

export async function userFromToken(token) {
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return null;
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { teamMemberships: { select: { teamId: true } } },
  });
  if (!user || !user.isActive || user.deletedAt) return null;
  user.teamIds = user.teamMemberships.map((m) => m.teamId);
  return user;
}

function tokenFromRequest(req) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[COOKIE_NAME];
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const user = await userFromToken(tokenFromRequest(req));
  if (!user) throw new ApiError(401, 'Authentication required', 'UNAUTHENTICATED');
  req.user = user;
  next();
});

export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new ApiError(401, 'Authentication required', 'UNAUTHENTICATED'));
  if (!roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to do this', 'FORBIDDEN'));
  next();
};

// Defends cookie-based auth against cross-site form posts (browsers cannot send this header cross-site without CORS preflight)
export function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.headers['x-requested-with'] !== 'SafeCity') {
    return next(new ApiError(403, 'Missing CSRF header', 'CSRF'));
  }
  next();
}
