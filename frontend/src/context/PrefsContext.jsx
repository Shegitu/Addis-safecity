import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { setLanguage as applyI18n } from '../i18n';
import i18n from '../i18n';
import { put } from '../services/api';

const Ctx = createContext(null);
export const usePrefs = () => useContext(Ctx);

const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

export function PrefsProvider({ children }) {
  const [theme, setThemeState] = useState(read('sc_theme', 'system'));
  const [highContrast, setHC] = useState(read('sc_hc', '0') === '1');
  const [fontScale, setFS] = useState(parseInt(read('sc_font', '100'), 10) || 100);
  const [language, setLang] = useState(i18n.language || 'en');
  const [systemDark, setSystemDark] = useState(matchMedia('(prefers-color-scheme: dark)').matches);
  const authed = useRef(false);
  const timer = useRef();

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const fn = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  const dark = theme === 'dark' || (theme === 'system' && systemDark);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); }, [dark]);
  useEffect(() => { document.documentElement.classList.toggle('hc', highContrast); }, [highContrast]);
  useEffect(() => { document.documentElement.style.fontSize = `${fontScale}%`; }, [fontScale]);

  const sync = useCallback((partial) => {
    if (!authed.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => put('/auth/preferences', partial).catch(() => {}), 600);
  }, []);

  const setTheme = (v) => { setThemeState(v); write('sc_theme', v); sync({ theme: v }); };
  const setHighContrast = (v) => { setHC(v); write('sc_hc', v ? '1' : '0'); sync({ highContrast: v }); };
  const setFontScale = (v) => { const n = Math.min(200, Math.max(80, v)); setFS(n); write('sc_font', String(n)); sync({ fontScale: n }); };
  const setLanguage = (code) => { applyI18n(code); setLang(code); sync({ language: code }); };

  // Called by AuthProvider after login / on page load with the server-side preferences
  const applyServer = useCallback((pref) => {
    authed.current = Boolean(pref);
    if (!pref) return;
    if (pref.theme) { setThemeState(pref.theme); write('sc_theme', pref.theme); }
    setHC(Boolean(pref.highContrast)); write('sc_hc', pref.highContrast ? '1' : '0');
    if (pref.fontScale) { setFS(pref.fontScale); write('sc_font', String(pref.fontScale)); }
    if (pref.language) { applyI18n(pref.language); setLang(pref.language); }
  }, []);
  const clearAuth = useCallback(() => { authed.current = false; }, []);

  const value = useMemo(
    () => ({ theme, dark, highContrast, fontScale, language, setTheme, setHighContrast, setFontScale, setLanguage, applyServer, clearAuth }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, dark, highContrast, fontScale, language, applyServer, clearAuth],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
