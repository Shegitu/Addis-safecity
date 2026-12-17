import { Server } from 'socket.io';
import { parse } from 'cookie';
import { allowedOrigins } from './config/env.js';
import { userFromToken, COOKIE_NAME } from './middleware/auth.js';
import { setIO } from './services/notification.service.js';

export function initSocket(httpServer) {
  const io = new Server(httpServer, { cors: { origin: allowedOrigins, credentials: true } });

  io.use(async (socket, next) => {
    try {
      const cookies = parse(socket.handshake.headers.cookie || '');
      const user = await userFromToken(cookies[COOKIE_NAME]);
      if (!user) return next(new Error('unauthorized'));
      socket.data.user = user;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const u = socket.data.user;
    socket.join(`user:${u.id}`);
    socket.join(`role:${u.role}`);
    (u.teamIds || []).forEach((t) => socket.join(`team:${t}`));
  });

  setIO(io);
  return io;
}
