import axios from 'axios';
import i18n from '../i18n';

const ORIGIN = import.meta.env.VITE_API_URL || '';
export const api = axios.create({
  baseURL: `${ORIGIN}/api`,
  withCredentials: true,
  // Required by the server's CSRF guard for state-changing requests
  headers: { 'X-Requested-With': 'SafeCity' },
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !String(err.config?.url).startsWith('/auth/')) {
      window.dispatchEvent(new Event('sc:unauthorized'));
    }
    return Promise.reject(err);
  },
);

export const get = (url, params) => api.get(url, { params }).then((r) => r.data.data);
export const getPage = (url, params) => api.get(url, { params }).then((r) => ({ data: r.data.data, meta: r.data.meta }));
export const post = (url, body, config) => api.post(url, body, config).then((r) => r.data.data);
export const put = (url, body) => api.put(url, body).then((r) => r.data.data);
export const patch = (url, body) => api.patch(url, body).then((r) => r.data.data);
export const del = (url) => api.delete(url).then((r) => r.data.data);

export const mediaUrl = (id) => `${ORIGIN}/api/media/${id}`;
export const socketOrigin = ORIGIN || undefined;

const CODE_KEYS = { FORBIDDEN: 'forbidden', VALIDATION_ERROR: 'validation', NOT_FOUND: 'notFound' };

/** Turns an API/axios error into a translated, user-friendly sentence. */
export function errorMessage(err) {
  const t = i18n.t.bind(i18n);
  if (!err?.response) return t('errors.network');
  const e = err.response.data?.error;
  const code = e?.code;
  if (code && i18n.exists(`errors.${code}`)) return t(`errors.${code}`);
  if (code && CODE_KEYS[code]) return t(`errors.${CODE_KEYS[code]}`);
  return e?.message || t('errors.generic');
}

/** { fieldName: message } from a 422 response */
export function fieldErrors(err) {
  const out = {};
  const d = err?.response?.data?.error?.details;
  if (Array.isArray(d)) d.forEach((x) => { if (x.field && !out[x.field]) out[x.field] = x.message; });
  return out;
}

export const formatDate = (d, lang, opts) =>
  d ? new Intl.DateTimeFormat(lang === 'om' ? 'en' : lang, opts || { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d)) : '';
