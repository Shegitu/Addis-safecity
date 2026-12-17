import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, UsersRound } from 'lucide-react';
import { get, post, patch, errorMessage } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Spinner, ErrorState, Modal, Field } from '../../components/ui';

const TYPES = ['FIRE', 'POLICE', 'MEDICAL', 'TRAFFIC', 'FLOOD', 'INFRASTRUCTURE', 'WASTE', 'OTHER'];

function TeamForm({ team, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [f, setF] = useState({ name: team?.name || '', type: team?.type || 'OTHER', description: team?.description || '', isActive: team?.isActive ?? true });
  const [err, setErr] = useState('');
  async function submit(e) {
    e.preventDefault(); setErr('');
    try { const body = { ...f, description: f.description || null }; if (team) await patch(`/admin/teams/${team.id}`, body); else await post('/admin/teams', body); toast.success(t('common.saved')); onSaved(); }
    catch (e2) { setErr(errorMessage(e2)); }
  }
  return (
    <Modal title={team ? team.name : t('admin.newTeam')} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        {err && <p className="err" role="alert">{err}</p>}
        <Field label={t('common.name')} required>{(a) => <input className="field" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} {...a} />}</Field>
        <Field label={t('admin.teamType')}>{(a) => <select className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} {...a}>{TYPES.map((x) => <option key={x} value={x}>{t(`teamTypes.${x}`)}</option>)}</select>}</Field>
        <Field label={t('admin.description')} optional>{(a) => <textarea className="field" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} {...a} />}</Field>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />{t('common.active')}</label>
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={onClose}>{t('common.cancel')}</button><button className="btn btn-primary">{t('common.save')}</button></div>
      </form>
    </Modal>
  );
}

export default function Teams() {
  const { t } = useTranslation();
  const [edit, setEdit] = useState(undefined);
  const { data, loading, error, reload } = useFetch(() => get('/admin/teams'), []);
  return (
    <div>
      <PageHeader title={t('nav.teams')}><button className="btn btn-primary" onClick={() => setEdit(null)}><Plus className="h-5 w-5" aria-hidden="true" />{t('admin.newTeam')}</button></PageHeader>
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.map((x) => (
            <li key={x.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div><h2 className="text-lg font-bold">{x.name}</h2><p className="text-sm text-muted">{t(`teamTypes.${x.type}`)} · {x.isActive ? t('common.active') : t('common.inactive')}</p></div>
                <button className="btn btn-secondary !min-h-0 py-1.5" onClick={() => setEdit(x)}>{t('common.edit')}</button>
              </div>
              {x.description && <p className="mt-2 text-sm">{x.description}</p>}
              <p className="mt-3 flex items-center gap-2 text-sm font-bold"><UsersRound className="h-4 w-4" aria-hidden="true" />{t('admin.teamMembers')}: {x.members.length}</p>
              <ul className="mt-1 text-sm text-muted">{x.members.map((m) => <li key={m.id}>{m.name} · {m.email}</li>)}</ul>
            </li>
          ))}
        </ul>
      )}
      {edit !== undefined && <TeamForm team={edit} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); reload({ silent: true }); }} />}
    </div>
  );
}
