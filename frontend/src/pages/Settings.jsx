import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { patch, put, post, del, errorMessage } from '../services/api';
import { PageHeader, Field, Modal } from '../components/ui';
import LanguageSelector from '../components/LanguageSelector';
import { RoleBadge } from '../components/Badges';

const Card = ({ title, children }) => <section className="card space-y-4 p-5"><h2 className="text-xl font-bold">{title}</h2>{children}</section>;

export default function Settings() {
  const { t } = useTranslation();
  const { user, refresh, logout } = useAuth();
  const p = usePrefs();
  const toast = useToast();
  const nav = useNavigate();
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [pref, setPref] = useState({ emailNotifications: user.preference?.emailNotifications ?? false, smsNotifications: user.preference?.smsNotifications ?? false });
  const [confirmDel, setConfirmDel] = useState(false);
  const [err, setErr] = useState({});

  const wrap = (key, fn) => async (e) => {
    e?.preventDefault();
    setErr((x) => ({ ...x, [key]: '' }));
    try { await fn(); toast.success(t('common.saved')); } catch (e2) { setErr((x) => ({ ...x, [key]: errorMessage(e2) })); }
  };
  const togglePref = (k) => async (e) => {
    const v = e.target.checked; setPref((s) => ({ ...s, [k]: v }));
    try { await put('/auth/preferences', { [k]: v }); } catch (e2) { toast.error(errorMessage(e2)); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title={t('settings.title')}><RoleBadge role={user.role} /></PageHeader>

      <Card title={t('settings.profile')}>
        <form className="space-y-4" onSubmit={wrap('profile', async () => { await patch('/auth/me', { name: profile.name, phone: profile.phone || null }); await refresh(); })}>
          <Field label={t('common.name')} required>{(a) => <input className="field" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} {...a} />}</Field>
          <Field label={t('common.email')}>{(a) => <input className="field" value={user.email} disabled {...a} />}</Field>
          <Field label={t('common.phone')} optional>{(a) => <input className="field" type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} {...a} />}</Field>
          {err.profile && <p className="err" role="alert">{err.profile}</p>}
          <button className="btn btn-primary">{t('common.save')}</button>
        </form>
      </Card>

      <Card title={t('settings.appearance')}>
        <div className="flex flex-wrap items-center gap-3"><span className="font-bold">{t('common.language')}</span><LanguageSelector /></div>
        <fieldset><legend className="label">{t('common.theme')}</legend>
          <div className="flex flex-wrap gap-2">{['light', 'dark', 'system'].map((v) => <button key={v} type="button" aria-pressed={p.theme === v} onClick={() => p.setTheme(v)} className={`btn ${p.theme === v ? 'btn-primary' : 'btn-secondary'}`}>{t(`common.${v}`)}</button>)}</div></fieldset>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={p.highContrast} onChange={(e) => p.setHighContrast(e.target.checked)} />{t('common.highContrast')}</label>
        <Field label={`${t('common.textSize')}: ${p.fontScale}%`}>{(a) => <input type="range" min="80" max="200" step="10" value={p.fontScale} onChange={(e) => p.setFontScale(+e.target.value)} className="w-full" {...a} />}</Field>
      </Card>

      <Card title={t('settings.notificationsPref')}>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={pref.emailNotifications} onChange={togglePref('emailNotifications')} />{t('settings.emailNotif')}</label>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={pref.smsNotifications} onChange={togglePref('smsNotifications')} />{t('settings.smsNotif')}</label>
        <p className="help">{t('settings.channelNote')}</p>
      </Card>

      <Card title={t('settings.password')}>
        <form className="space-y-4" onSubmit={wrap('pw', async () => { await post('/auth/change-password', pw); setPw({ currentPassword: '', newPassword: '' }); })}>
          <Field label={t('settings.currentPassword')} required>{(a) => <input className="field" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} {...a} />}</Field>
          <Field label={t('settings.newPassword')} required help={t('auth.passwordHint')}>{(a) => <input className="field" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} {...a} />}</Field>
          {err.pw && <p className="err" role="alert">{err.pw}</p>}
          <button className="btn btn-primary">{t('common.save')}</button>
        </form>
      </Card>

      {user.role === 'RESIDENT' && (
        <Card title={t('settings.danger')}>
          <p>{t('settings.dangerHelp')}</p>
          <button className="btn btn-danger" onClick={() => setConfirmDel(true)}>{t('settings.danger')}</button>
        </Card>
      )}
      {confirmDel && (
        <Modal title={t('settings.danger')} onClose={() => setConfirmDel(false)}>
          <p className="mb-4">{t('settings.dangerHelp')}</p>
          <div className="flex justify-end gap-2"><button className="btn btn-secondary" onClick={() => setConfirmDel(false)}>{t('common.cancel')}</button>
            <button className="btn btn-danger" onClick={async () => { try { await del('/auth/me'); await logout(); nav('/'); } catch (e) { toast.error(errorMessage(e)); } }}>{t('settings.dangerConfirm')}</button></div>
        </Modal>
      )}
    </div>
  );
}
