import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

// Lazily created so pure-logic unit tests can run without a generated client or database.
let client;
const get = () =>
  (client ??= new PrismaClient({ log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'] }));

export const prisma = new Proxy({}, { get: (_t, prop) => get()[prop] });
