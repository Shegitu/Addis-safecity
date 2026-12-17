import http from 'node:http';
import { env } from './config/env.js';
import { prisma } from './config/db.js';
import app from './app.js';
import { initSocket } from './socket.js';
import { scheduleRetention } from './jobs/retention.js';

const server = http.createServer(app);
initSocket(server);

server.listen(env.PORT, () => {
  console.log(`Addis SafeCity API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  scheduleRetention();
});

const shutdown = async (signal) => {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
