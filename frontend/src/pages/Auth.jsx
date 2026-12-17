import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth, homePath } from '../context/AuthContext';
import { errorMessage, fieldErrors } from '../services/api';
import { Field } from '../components/ui';

function PasswordInput(props) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  return (
    <div className="flex gap-2">
      <input className="field" type={show ? 'text' : 'password'} {...props} />
      <button type="button" className="btn btn-secondary" onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? t('common.hide') : t('common.show')}</button>
    </div>
  );
}

export function Login() {
  const { t } = useTranslation();
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={homePath(user.role)} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const u = await login(f.email, f.password);
      nav(loc.state?.from || homePath(u.role), { replace: true });
    } catch (e2) { setErr(errorMessage(e2)); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-3xl font-bold">{t('auth.loginTitle')}</h1>
      <form onSubmit={submit} className="card space-y-4 p-5" noValidate>
        {err && <p className="err rounded-md border border-emergency p-3" role="alert">{err}</p>}
        <Field label={t('common.email')} required>
          {(a) => <input className="field" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} {...a} />}
        </Field>
        <Field label={t('common.password')} required>
          {(a) => <PasswordInput autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} {...a} />}
        </Field>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? t('common.loading') : t('nav.login')}</button>
      </form>
      <p className="mt-4">{t('auth.noAccount')} <Link className="link" to="/register">{t('nav.register')}</Link></p>
    </div>
  );
}

export function Register() {
  const { t } = useTranslation();
  const { user, register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [errs, setErrs] = useState({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={homePath(user.role)} replace />;

  async function submit(e) {
    e.preventDefault();
    const local = {};
    if (f.name.trim().length < 2) local.name = t('errors.required');
    if (!/^\S+@\S+\.\S+$/.test(f.email)) local.email = t('errors.required');
    if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) local.password = t('auth.passwordHint');
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy(true); setErr('');
    try {
      const u = await register({ ...f, phone: f.phone || undefined });
      nav(homePath(u.role), { replace: true });
    } catch (e2) {
      const fe = fieldErrors(e2);
      setErrs(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v])));
      setErr(errorMessage(e2));
    } finally { setBusy(false); }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-3xl font-bold">{t('auth.registerTitle')}</h1>
      <form onSubmit={submit} className="card space-y-4 p-5" noValidate>
        {err && <p className="err rounded-md border border-emergency p-3" role="alert">{err}</p>}
        <Field label={t('auth.fullName')} required error={errs.name}>{(a) => <input className="field" autoComplete="name" value={f.name} onChange={set('name')} {...a} />}</Field>
        <Field label={t('common.email')} required error={errs.email}>{(a) => <input className="field" type="email" autoComplete="email" value={f.email} onChange={set('email')} {...a} />}</Field>
        <Field label={t('common.phone')} optional error={errs.phone}>{(a) => <input className="field" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} {...a} />}</Field>
        <Field label={t('common.password')} required help={t('auth.passwordHint')} error={errs.password}>
          {(a) => <PasswordInput autoComplete="new-password" value={f.password} onChange={set('password')} {...a} />}
        </Field>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? t('common.loading') : t('nav.register')}</button>
      </form>
      <p className="mt-4">{t('auth.haveAccount')} <Link className="link" to="/login">{t('nav.login')}</Link></p>
    </div>
  );
}
