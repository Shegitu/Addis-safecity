import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get, post } from '../services/api';
import { usePrefs } from './PrefsContext';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export const homePath = (role) =>
  ({ RESIDENT: '/app', ADMIN: '/admin', TEAM: '/team', AUTHORITY: '/authority' }[role] || '/');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const prefs = usePrefs();

  const accept = useCallback((u) => { setUser(u); prefs.applyServer(u?.preference); return u; }, [prefs]);

  useEffect(() => {
    get('/auth/me').then(accept).catch(() => setUser(null)).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onUnauth = () => { setUser(null); prefs.clearAuth(); };
    window.addEventListener('sc:unauthorized', onUnauth);
    return () => window.removeEventListener('sc:unauthorized', onUnauth);
  }, [prefs]);

  // Login with email OR phone (the backend expects the field name "identifier")
  const login = useCallback(
    async (identifier, password) => accept(await post('/auth/login', { identifier, password })),
    [accept],
  );

  // This was missing from your file
  const register = useCallback(
    async (data) => accept(await post('/auth/register', { ...data, language: prefs.language })),
    [accept, prefs.language],
  );

  const logout = useCallback(async () => {
    await post('/auth/logout').catch(() => {});
    setUser(null);
    prefs.clearAuth();
  }, [prefs]);

  const refresh = useCallback(() => get('/auth/me').then(accept), [accept]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh }),
    [user, loading, login, register, logout, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}