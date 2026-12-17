import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { get, post, put, errorMessage, fieldErrors } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { PRIORITIES } from '../../constants/colors';
import { PageHeader, Spinner, ErrorState, Modal, Field } from '../../components/ui';
import { CategoryBadge, PriorityBadge } from '../../components/Badges';

function CategoryForm({ cat, teams, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [f, setF] = useState({
    key: cat?.key || '', nameEn: cat?.nameEn || '', nameAm: cat?.nameAm || '', nameOm: cat?.nameOm || '', nameTi: cat?.nameTi || '',
    color: cat?.color || '#64748B', icon: cat?.icon || 'alert-triangle', defaultPriority: cat?.defaultPriority || 'MEDIUM',
    isEmergency: cat?.isEmergency || false, isActive: cat?.isActive ?? true, sortOrder: cat?.sortOrder ?? 99, teamIds: cat?.teams?.map((x) => x.id) || [],
  });
  const [errs, setErrs] = useState({});
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr(''); setErrs({});
    const body = { ...f, nameAm: f.nameAm || null, nameOm: f.nameOm || null, nameTi: f.nameTi || null, sortOrder: Number(f.sortOrder) };
    try { if (cat) await put(`/admin/categories/${cat.id}`, body); else await post('/admin/categories', body); toast.success(t('common.saved')); onSaved(); }
    catch (e2) { setErrs(fieldErrors(e2)); setErr(errorMessage(e2)); }
  }
  const move = (id, dir) => { const a = [...f.teamIds]; const i = a.indexOf(id); const j = i + dir; if (i < 0 || j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setF({ ...f, teamIds: a }); };
  const toggleTeam = (id, on) => setF({ ...f, teamIds: on ? [...f.teamIds, id] : f.teamIds.filter((x) => x !== id) });

  return (
    <Modal title={cat ? cat.nameEn : t('admin.newCategory')} onClose={onClose} wide>
      <form className="space-y-4" onSubmit={submit}>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('admin.categoryKey')} required error={errs.key}>{(a) => <input className="field font-mono" required disabled={Boolean(cat)} value={f.key} onChange={set('key')} {...a} />}</Field>
          <Field label="English" required error={errs.nameEn}>{(a) => <input className="field" required value={f.nameEn} onChange={set('nameEn')} {...a} />}</Field>
          <Field label="አማርኛ" optional>{(a) => <input className="field" lang="am" value={f.nameAm} onChange={set('nameAm')} {...a} />}</Field>
          <Field label="Afaan Oromoo" optional>{(a) => <input className="field" lang="om" value={f.nameOm} onChange={set('nameOm')} {...a} />}</Field>
          <Field label="ትግርኛ" optional>{(a) => <input className="field" lang="ti" value={f.nameTi} onChange={set('nameTi')} {...a} />}</Field>
          <Field label={t('admin.defaultPriority')}>{(a) => <select className="field" value={f.defaultPriority} onChange={set('defaultPriority')} {...a}>{PRIORITIES.map((p) => <option key={p} value={p}>{t(`priority.${p}`)}</option>)}</select>}</Field>
          <Field label={t('admin.color')}>{(a) => <input className="field !p-1" type="color" value={f.color} onChange={set('color')} {...a} />}</Field>
          <Field label={t('admin.icon')} help="flame, waves, car, traffic-cone, building-2, heart-pulse, construction, lightbulb-off, trash-2, wind, wrench, alert-triangle">{(a) => <input className="field font-mono" value={f.icon} onChange={set('icon')} {...a} />}</Field>
        </div>
        <fieldset>
          <legend className="label">{t('admin.routingTeams')}</legend>
          <ul className="space-y-1">
            {f.teamIds.map((id, i) => { const tm = teams.find((x) => x.id === id); return tm && (
              <li key={id} className="flex items-center gap-2 rounded border border-line p-2"><span className="w-6 text-center font-bold">{i + 1}</span><span className="flex-1">{tm.name}</span>
                <button type="button" className="btn btn-ghost !min-h-0 p-1.5" onClick={() => move(id, -1)} aria-label="↑">↑</button><button type="button" className="btn btn-ghost !min-h-0 p-1.5" onClick={() => move(id, 1)} aria-label="↓">↓</button>
                <button type="button" className="btn btn-ghost !min-h-0 p-1.5" onClick={() => toggleTeam(id, false)} aria-label={t('common.delete')}>✕</button></li>); })}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">{teams.filter((x) => !f.teamIds.includes(x.id)).map((x) => <button key={x.id} type="button" className="btn btn-secondary !min-h-0 py-1.5 text-sm" onClick={() => toggleTeam(x.id, true)}>+ {x.name}</button>)}</div>
        </fieldset>
        <div className="flex flex-wrap gap-6">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={f.isActive} onChange={set('isActive')} />{t('common.active')}</label>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={f.isEmergency} onChange={set('isEmergency')} />{t('chat.emergencyTitle')}</label>
        </div>
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={onClose}>{t('common.cancel')}</button><button className="btn btn-primary">{t('common.save')}</button></div>
      </form>
    </Modal>
  );
}

export default function Categories() {
  const { t } = useTranslation();
  const [edit, setEdit] = useState(undefined);
  const cats = useFetch(() => get('/admin/categories'), []);
  const teams = useFetch(() => get('/admin/teams'), []);
  return (
    <div>
      <PageHeader title={t('nav.categories')}><button className="btn btn-primary" onClick={() => setEdit(null)}><Plus className="h-5 w-5" aria-hidden="true" />{t('admin.newCategory')}</button></PageHeader>
      {cats.loading ? <Spinner /> : cats.error ? <ErrorState message={cats.error} onRetry={cats.reload} /> : (
        <ul className="space-y-3">
          {cats.data.map((c) => (
            <li key={c.id} className="card flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1"><CategoryBadge category={c} /><p className="mt-1 text-sm text-muted">{c.teams.map((x) => x.name).join(' → ') || '–'}</p></div>
              <PriorityBadge priority={c.defaultPriority} />{!c.isActive && <span className="text-sm font-bold text-muted">{t('common.inactive')}</span>}
              <button className="btn btn-secondary !min-h-0 py-1.5" onClick={() => setEdit(c)}>{t('common.edit')}</button>
            </li>
          ))}
        </ul>
      )}
      {edit !== undefined && teams.data && <CategoryForm cat={edit} teams={teams.data} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); cats.reload({ silent: true }); }} />}
    </div>
  );
}
