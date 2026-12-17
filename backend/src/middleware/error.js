import { ZodError } from 'zod';
import multer from 'multer';
import { Prisma } from '@prisma/client';
import { ApiError } from '../utils/helpers.js';
import { env } from '../config/env.js';
import { discardFiles } from './upload.js';

export const notFound = (req, _res, next) => next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again.';
  let details;

  if (err instanceof ApiError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 422;
    code = 'VALIDATION_ERROR';
    message = 'Please check the highlighted fields.';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = 'UPLOAD_ERROR';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'A file is too large.' : `Upload problem: ${err.message}`;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      status = 409; code = 'CONFLICT'; message = 'That value is already in use.';
    } else if (err.code === 'P2025') {
      status = 404; code = 'NOT_FOUND'; message = 'Record not found.';
    } else if (err.code === 'P2003') {
      status = 409; code = 'CONFLICT'; message = 'This record is linked to other data.';
    }
  } else if (err.message === 'CORS origin not allowed') {
    status = 403; code = 'CORS'; message = 'Origin not allowed.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; code = 'BAD_JSON'; message = 'Invalid JSON body.';
  }

  if (req.files && !req.filesConsumed) discardFiles(req); // do not keep uploads of failed requests
  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}), ...(env.NODE_ENV === 'development' && status >= 500 ? { stack: err.stack } : {}) },
  });
}
