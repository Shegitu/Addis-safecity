import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useTranslation } from 'react-i18next';
import { getPage, post, socketOrigin } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const Ctx = createContext(null);
export const useNotifications = () => useContext(Ctx);

// Translate a stored notification (type + params) into the user's language
export function notificationText(t, n) {
  const p = n.params || {};
  const params = {
    ...p,
    status: p.status ? (n.type === 'TEAM_UPDATE' ? t(`assignmentStatus.${p.status}`) : t(`status.${p.status}`)) : undefined,
    teamType: p.teamType ? t(`teamTypes.${p.teamType}`) : undefined,
  };
  return t(`notifications.types.${n.type}`, { ...params, defaultValue: t('nav.notifications') });
}

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [socket, setSocket] = useState(null);
  const tRef = useRef(t);
  tRef.current = t;

  const refresh = useCallback(async () => {
    try {
      const { data, meta } = await getPage('/notifications');
      setItems(data); setUnread(meta?.unread ?? 0);
    } catch { /* offline */ }
  }, []);

  useEffect(() => {
    if (!user) { setItems([]); setUnread(0); setSocket(null); return undefined; }
    refresh();
    const s = io(socketOrigin, { withCredentials: true, transports: ['websocket', 'polling'] });
    s.on('notification:new', (n) => {
      setItems((l) => [n, ...l].slice(0, 50));
      setUnread((c) => c + 1);
      toast.push(notificationText(tRef.current, n));
    });
    setSocket(s);
    return () => { s.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const markRead = useCallback(async (id) => {
    setItems((l) => l.map((n) => (n.id === id && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnread((c) => Math.max(0, c - 1));
    post(`/notifications/${id}/read`).catch(() => {});
  }, []);
  const markAll = useCallback(async () => {
    setItems((l) => l.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
    setUnread(0);
    post('/notifications/read-all').catch(() => {});
  }, []);

  const value = useMemo(() => ({ items, unread, socket, refresh, markRead, markAll }), [items, unread, socket, refresh, markRead, markAll]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Calls handler when the server announces an incident change (list/detail screens refetch). */
export function useIncidentEvents(handler) {
  const { socket } = useNotifications();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return undefined;
    const fn = (e) => ref.current?.(e);
    socket.on('incident:updated', fn);
    socket.on('incident:created', fn);
    return () => { socket.off('incident:updated', fn); socket.off('incident:created', fn); };
  }, [socket]);
}
