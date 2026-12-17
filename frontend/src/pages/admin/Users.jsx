import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { get, getPage, post, patch, errorMessage, fieldErrors, formatDate } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, Spinner, ErrorState, Pagination, Modal, Field } from '../../components/ui';
import { RoleBadge } from '../../components/Badges';

const ROLES = ['RESIDENT', 'ADMIN', 'TEAM', 'AUTHORITY'];

function UserForm({ user, teams, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const isNew = !user;
  const [f, setF] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', password: '', role: user?.role || 'RESIDENT', isActive: user?.isActive ?? true, teamIds: user?.teams?.map((x) => x.id) || [] });
  const [errs, setErrs] = useState({});
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr(''); setErrs({});
    try {
      if (isNew) await post('/admin/users', { name: f.name, email: f.email, phone: f.phone || null, password: f.password, role: f.role, teamIds: f.role === 'TEAM' ? f.teamIds : [] });
      else await patch(`/admin/users/${user.id}`, { name: f.name, phone: f.phone || null, role: f.role, isActive: f.isActive, teamIds: f.role === 'TEAM' ? f.teamIds : [], ...(f.password ? { newPassword: f.password } : {}) });
      toast.success(t('common.saved')); onSaved();
    } catch (e2) { setErrs(fieldErrors(e2)); setErr(errorMessage(e2)); }
  }
  return (
    <Modal title={isNew ? t('admin.newUser') : user.name} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        {err && <p className="err" role="alert">{err}</p>}
        <Field label={t('common.name')} required error={errs.name}>{(a) => <input className="field" required value={f.name} onChange={set('name')} {...a} />}</Field>
        <Field label={t('common.email')} required error={errs.email}>{(a) => <input className="field" type="email" required disabled={!isNew} value={f.email} onChange={set('email')} {...a} />}</Field>
        <Field label={t('common.phone')} optional error={errs.phone}>{(a) => <input className="field" type="tel" value={f.phone} onChange={set('phone')} {...a} />}</Field>
        <Field label={isNew ? t('common.password') : t('admin.resetPassword')} required={isNew} optional={!isNew} help={t('auth.passwordHint')} error={errs.password || errs.newPassword}>{(a) => <input className="field" type="password" autoComplete="new-password" required={isNew} value={f.password} onChange={set('password')} {...a} />}</Field>
        <Field label={t('common.role')}>{(a) => <select className="field" value={f.role} onChange={set('role')} {...a}>{ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}</select>}</Field>
        {f.role === 'TEAM' && (
          <fieldset><legend className="label">{t('admin.teamMembers')}</legend>
            <div className="grid gap-1">{teams.map((x) => (
              <label key={x.id} className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--primary))]" checked={f.teamIds.includes(x.id)} onChange={(e) => setF({ ...f, teamIds: e.target.checked ? [...f.teamIds, x.id] : f.teamIds.filter((i) => i !== x.id) })} />{x.name}</label>
            ))}</div></fieldset>
        )}
        {!isNew && <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={f.isActive} onChange={set('isActive')} />{t('common.active')}</label>}
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={onClose}>{t('common.cancel')}</button><button className="btn btn-primary">{t('common.save')}</button></div>
      </form>
    </Modal>
  );
}

export default function Users() {
  const { t, i18n } = useTranslation();
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState(undefined); // undefined closed | null new | user
  const teams = useFetch(() => get('/admin/teams'), []);
  const { data, loading, error, reload } = useFetch(() => getPage('/admin/users', { q: q || undefined, role: role || undefined, page }), [q, role, page]);

  return (
    <div>
      <PageHeader title={t('nav.users')}><button className="btn btn-primary" onClick={() => setEdit(null)}><Plus className="h-5 w-5" aria-hidden="true" />{t('admin.newUser')}</button></PageHeader>
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2">
        <Field label={t('common.search')}>{(a) => <input className="field" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} {...a} />}</Field>
        <Field label={t('common.role')}>{(a) => <select className="field" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} {...a}><option value="">{t('common.all')}</option>{ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}</select>}</Field>
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead><tr className="border-b border-line">{['common.name', 'common.email', 'common.role', 'common.status', 'nav.teams', ''].map((k, i) => <th key={i} scope="col" className="p-3 text-start">{k && t(k)}</th>)}</tr></thead>
            <tbody>{data.data.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0">
                <td className="p-3 font-bold">{u.name}</td><td className="p-3">{u.email}</td><td className="p-3"><RoleBadge role={u.role} /></td>
                <td className="p-3">{u.isActive ? t('common.active') : t('common.inactive')}<p className="text-xs text-muted">{u.lastLoginAt && formatDate(u.lastLoginAt, i18n.language)}</p></td>
                <td className="p-3">{u.teams.map((x) => x.name).join(', ') || '–'}</td>
                <td className="p-3 text-end"><button className="btn btn-secondary !min-h-0 py-1.5" onClick={() => setEdit(u)} disabled={u.id === me.id && false}>{t('common.edit')}</button></td>
              </tr>))}</tbody>
          </table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}
      {edit !== undefined && <UserForm user={edit} teams={teams.data || []} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); reload({ silent: true }); }} />}
    </div>
  );
}
