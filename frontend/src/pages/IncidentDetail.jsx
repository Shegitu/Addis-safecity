import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Navigation, ShieldQuestion } from 'lucide-react';
import { get, post, patch, del, errorMessage, formatDate } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useIncidentEvents } from '../context/NotificationContext';
import { categoryName } from '../i18n';
import { PRIORITIES } from '../constants/colors';
import { Spinner, ErrorState, Field, Modal } from '../components/ui';
import { StatusBadge, PriorityBadge, CategoryBadge, AssignmentBadge, SampleTag } from '../components/Badges';
import MediaGallery from '../components/MediaGallery';
import Timeline from '../components/Timeline';
import SpeakButton from '../components/SpeakButton';
import IncidentMap from '../components/IncidentMap';
import AssignmentActions from '../components/AssignmentActions';

const Card = ({ title, children, action }) => (
  <section className="card p-5">
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{title}</h2>{action}</div>
    {children}
  </section>
);

function AdminPanel({ inc, onDone }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [modal, setModal] = useState(null); // {type}
  const [text, setText] = useState('');
  const [teamId, setTeamId] = useState('');
  const [dupCode, setDupCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const teams = useFetch(() => get('/admin/teams'), []);
  const cats = useFetch(() => get('/public/categories'), []);

  const run = async (fn) => {
    setBusy(true); setErr('');
    try { await fn(); toast.success(t('common.saved')); setModal(null); setText(''); onDone(); } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  };
  const setStatus = (status, note) => run(() => post(`/incidents/${inc.id}/status`, { status, note: note || undefined }));
  const can = (...s) => s.includes(inc.status);
  const canAssign = can('VERIFIED', 'ASSIGNED', 'RESPONDING', 'UNABLE_TO_RESOLVE', 'REOPENED');
  const suggestedIds = new Set((inc.suggestedTeams || []).map((x) => x.id));
  const activeTeams = (teams.data || []).filter((x) => x.isActive);

  return (
    <Card title={t('admin.actions')}>
      <div className="flex flex-wrap gap-2">
        {can('SUBMITTED') && <button className="btn btn-secondary" disabled={busy} onClick={() => setStatus('UNDER_VERIFICATION')}>{t('admin.markVerifying')}</button>}
        {can('SUBMITTED', 'UNDER_VERIFICATION', 'REOPENED') && <button className="btn btn-primary" disabled={busy} onClick={() => setStatus('VERIFIED')}>{t('admin.verify')}</button>}
        {can('SUBMITTED', 'UNDER_VERIFICATION') && <button className="btn btn-secondary" onClick={() => setModal({ type: 'info' })}>{t('admin.requestInfo')}</button>}
        {can('SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED', 'REOPENED', 'UNABLE_TO_RESOLVE') && <button className="btn btn-danger" onClick={() => setModal({ type: 'reject' })}>{t('admin.reject')}</button>}
        {can('RESOLVED', 'REJECTED', 'UNABLE_TO_RESOLVE') && <button className="btn btn-secondary" onClick={() => setModal({ type: 'reopen' })}>{t('admin.reopen')}</button>}
        <button className="btn btn-secondary" onClick={() => setModal({ type: 'dup' })}>{t('admin.markDuplicate')}</button>
      </div>
      {err && !modal && <p className="err" role="alert">{err}</p>}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.priority')}>
          {(a) => <select className="field" value={inc.priority} onChange={(e) => run(() => patch(`/incidents/${inc.id}/classification`, { priority: e.target.value }))} {...a}>{PRIORITIES.map((p) => <option key={p} value={p}>{t(`priority.${p}`)}</option>)}</select>}
        </Field>
        <Field label={t('admin.category')}>
          {(a) => <select className="field" value={inc.category.id} onChange={(e) => run(() => patch(`/incidents/${inc.id}/classification`, { priority: inc.priority, categoryId: e.target.value }))} {...a}>{cats.data?.map((c) => <option key={c.id} value={c.id}>{categoryName(c, i18n.language)}</option>)}</select>}
        </Field>
      </div>

      {canAssign && (
        <div className="mt-5 space-y-3 border-t border-line pt-4">
          <h3 className="font-bold">{t('admin.assignTo')}</h3>
          <Field label={t('nav.teams')}>
            {(a) => (
              <select className="field" value={teamId} onChange={(e) => setTeamId(e.target.value)} {...a}>
                <option value="" />
                {activeTeams.some((x) => suggestedIds.has(x.id)) && <optgroup label={t('admin.suggestedTeams')}>{activeTeams.filter((x) => suggestedIds.has(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>}
                <optgroup label={t('admin.otherTeams')}>{activeTeams.filter((x) => !suggestedIds.has(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
              </select>
            )}
          </Field>
          <Field label={t('admin.assignNote')} optional>{(a) => <textarea className="field" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} {...a} />}</Field>
          <button className="btn btn-primary" disabled={!teamId || busy} onClick={() => run(() => post(`/incidents/${inc.id}/assign`, { teamId, note: text.trim() || undefined }).then(() => setTeamId('')))}>{t('admin.assign')}</button>
        </div>
      )}

      {modal && (
        <Modal title={{ info: t('admin.requestInfo'), reject: t('admin.reject'), reopen: t('admin.reopen'), dup: t('admin.markDuplicate') }[modal.type]} onClose={() => { setModal(null); setErr(''); }}>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (modal.type === 'info') run(() => post(`/incidents/${inc.id}/request-info`, { message: text })); else if (modal.type === 'dup') run(async () => { const list = await get('/incidents', { q: dupCode.trim(), limit: 5 }); const m = list.find((x) => x.referenceCode.toLowerCase() === dupCode.trim().toLowerCase()); if (!m) throw new Error('nf'); await post(`/incidents/${inc.id}/duplicate-of`, { duplicateOfId: m.id }); }); else setStatus(modal.type === 'reject' ? 'REJECTED' : 'REOPENED', text); }}>
            {modal.type === 'dup' ? (
              <Field label={t('admin.duplicateId')} required>{(a) => <input className="field font-mono" value={dupCode} onChange={(e) => setDupCode(e.target.value)} {...a} />}</Field>
            ) : (
              <Field label={modal.type === 'info' ? t('admin.requestInfoPlaceholder') : t('admin.explanation')} required>{(a) => <textarea className="field" rows={4} value={text} onChange={(e) => setText(e.target.value)} required minLength={5} maxLength={1000} {...a} />}</Field>
            )}
            {err && <p className="err" role="alert">{err === 'nf' ? t('errors.notFound') : err}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>{t('common.cancel')}</button><button className="btn btn-primary" disabled={busy}>{t('common.confirm')}</button></div>
          </form>
        </Modal>
      )}
    </Card>
  );
}

export default function IncidentDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const toast = useToast();
  const { data: inc, loading, error, reload } = useFetch(() => get(`/incidents/${id}`), [id]);
  const [note, setNote] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  useIncidentEvents((e) => { if (e.id === id) reload({ silent: true }); });

  if (loading) return <Spinner />;
  if (error) return <div className="space-y-4"><ErrorState message={error === t('errors.notFound') ? t('incident.notFound') : error} onRetry={reload} /><Link className="btn btn-secondary" to="/"><ArrowLeft className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />{t('common.back')}</Link></div>;

  const isStaff = user.role === 'ADMIN';
  const myAssignments = (inc.assignments || []).filter((a) => user.teamIds?.includes(a.team.id));
  const spoken = `${inc.title}. ${categoryName(inc.category, i18n.language)}. ${t(`status.${inc.status}`)}. ${inc.description}`;
  const canNote = user.role !== 'AUTHORITY';

  async function addNote(e) {
    e.preventDefault();
    if (!note.trim()) return;
    setBusy(true);
    try { await post(`/incidents/${id}/notes`, { body: note.trim(), isPublic: user.role === 'RESIDENT' ? true : isPublic }); setNote(''); toast.success(t('common.saved')); reload({ silent: true }); }
    catch (e2) { toast.error(errorMessage(e2)); } finally { setBusy(false); }
  }
  async function cancel() {
    try { await post(`/incidents/${id}/cancel`, {}); setConfirmCancel(false); reload({ silent: true }); } catch (e) { toast.error(errorMessage(e)); setConfirmCancel(false); }
  }
  async function unassign(aid) {
    try { await del(`/incidents/${id}/assignments/${aid}`); reload({ silent: true }); } catch (e) { toast.error(errorMessage(e)); }
  }

  return (
    <div className="space-y-6">
      <button type="button" className="link inline-flex items-center gap-1" onClick={() => nav(-1)}><ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />{t('common.back')}</button>

      <header>
        <div className="flex flex-wrap items-center gap-2"><StatusBadge status={inc.status} /><PriorityBadge priority={inc.priority} /><CategoryBadge category={inc.category} />{inc.isDemo && <SampleTag />}</div>
        <h1 className="mt-3 text-3xl font-bold">{inc.title}</h1>
        <p className="mt-1 text-muted"><span className="font-mono">{inc.referenceCode}</span> · {t('incident.reportedOn', { date: formatDate(inc.createdAt, i18n.language) })}</p>
        {inc.duplicateOfId && <p className="mt-2 rounded border border-warning p-2 text-sm">{t('incident.duplicateOf')}</p>}
        <div className="mt-3"><SpeakButton text={spoken} /></div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Card title={t('incident.description')}>
            <p className="whitespace-pre-wrap">{inc.description}</p>
            <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div><dt className="font-bold">{t('incident.occurred')}</dt><dd>{formatDate(inc.occurredAt, i18n.language)}</dd></div>
              {inc.neighborhood && <div><dt className="font-bold">{t('common.neighborhood')}</dt><dd>{inc.neighborhood}</dd></div>}
              {inc.address && <div><dt className="font-bold">{t('report.address')}</dt><dd>{inc.address}</dd></div>}
              <div><dt className="font-bold">{t('incident.reporter')}</dt><dd className="inline-flex items-center gap-1">{inc.reporter?.name ? <>{inc.reporter.name}{inc.reporter.email && ` · ${inc.reporter.email}`}{inc.reporter.phone && ` · ${inc.reporter.phone}`}</> : <><ShieldQuestion className="h-4 w-4" aria-hidden="true" />{t('incident.anonymousReporter')}</>}{isStaff && inc.anonymous && <span className="ms-2 rounded border border-line px-1.5 text-xs">{t('incident.anonymousReporter')}</span>}</dd></div>
            </dl>
          </Card>

          {user.role !== 'AUTHORITY' && <Card title={t('incident.media')}><MediaGallery media={inc.media} /></Card>}

          <Card title={t('incident.updates')}>
            {inc.notes.length === 0 ? <p className="text-muted">{t('incident.noUpdates')}</p> : (
              <ul className="space-y-3">
                {inc.notes.map((n) => (
                  <li key={n.id} className="rounded-md border border-line p-3">
                    <p className="whitespace-pre-wrap">{n.body}</p>
                    <p className="mt-1 text-sm text-muted">{n.authorName ? `${n.authorName} · ` : ''}{t(`roles.${n.authorRole}`)} · {formatDate(n.createdAt, i18n.language)}{!n.isPublic && ` · ${t('incident.internal')}`}</p>
                    {n.media?.length > 0 && <MediaGallery media={n.media} />}
                  </li>
                ))}
              </ul>
            )}
            {inc.media?.some((m) => m.origin === 'EVIDENCE') && <div className="mt-4"><MediaGallery media={inc.media.filter((m) => m.origin === 'EVIDENCE')} /></div>}
            {canNote && (
              <form onSubmit={addNote} className="mt-4 space-y-3 border-t border-line pt-4">
                <Field label={t('incident.addUpdate')}>{(a) => <textarea className="field" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('incident.updatePlaceholder')} {...a} />}</Field>
                {user.role !== 'RESIDENT' && <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />{t('incident.visibleToReporter')}</label>}
                <button className="btn btn-secondary" disabled={busy || !note.trim()}>{t('common.submit')}</button>
              </form>
            )}
          </Card>

          <Card title={t('incident.history')}><Timeline history={inc.history} /></Card>
        </div>

        <div className="space-y-6">
          <Card title={t('common.location')}>
            {inc.latitude != null && <IncidentMap incidents={[inc]} height="14rem" linkBase="/incidents" />}
            <p className="mt-2 text-sm text-muted">{inc.latitude?.toFixed(5)}, {inc.longitude?.toFixed(5)} · {inc.locationSource}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <a className="btn btn-secondary" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${inc.latitude}%2C${inc.longitude}`}><Navigation className="h-5 w-5" aria-hidden="true" />{t('common.directions')} · {t('common.openOSM')}</a>
              <a className="btn btn-secondary" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${inc.latitude},${inc.longitude}`}>{t('common.openGoogle')}</a>
            </div>
          </Card>

          <Card title={t('incident.teams')}>
            {inc.assignments.length === 0 ? <p className="text-muted">{t('incident.noTeams')}</p> : (
              <ul className="space-y-3">
                {inc.assignments.map((a) => (
                  <li key={a.id} className="rounded-md border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{a.team.name || t(`teamTypes.${a.team.type}`)}</p><AssignmentBadge status={a.status} /></div>
                    <p className="text-sm text-muted">{formatDate(a.createdAt, i18n.language)}</p>
                    {a.declineReason && <p className="mt-1 text-sm">{t('common.reason')}: {a.declineReason}</p>}
                    {isStaff && ['PENDING', 'ACCEPTED', 'RESPONDING', 'ON_HOLD'].includes(a.status) && <button className="btn btn-secondary mt-2 !min-h-0 py-1.5 text-sm" onClick={() => unassign(a.id)}>{t('admin.unassign')}</button>}
                    {user.teamIds?.includes(a.team.id) && <div className="mt-3 border-t border-line pt-3"><AssignmentActions assignment={a} onDone={() => reload({ silent: true })} /></div>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {isStaff && <AdminPanel inc={inc} onDone={() => reload({ silent: true })} />}

          {user.role === 'RESIDENT' && ['SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED'].includes(inc.status) && (
            <Card title={t('incident.cancel')}>
              <p className="help mb-3">{t('incident.cancelHelp')}</p>
              <button className="btn btn-danger" onClick={() => setConfirmCancel(true)}>{t('incident.cancel')}</button>
            </Card>
          )}
          {myAssignments.length === 0 && user.role === 'TEAM' && null}
        </div>
      </div>

      {confirmCancel && (
        <Modal title={t('incident.cancelConfirm')} onClose={() => setConfirmCancel(false)}>
          <div className="flex justify-end gap-2"><button className="btn btn-secondary" onClick={() => setConfirmCancel(false)}>{t('common.no')}</button><button className="btn btn-danger" onClick={cancel}>{t('common.yes')}</button></div>
        </Modal>
      )}
    </div>
  );
}
