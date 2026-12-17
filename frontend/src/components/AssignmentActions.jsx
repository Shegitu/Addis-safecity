import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X, Upload } from 'lucide-react';
import { post, errorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Field } from './ui';

const MAX_FILE_MB = 50;

/** Accept/decline a pending assignment, or post progress (with evidence) on an accepted one. */
export default function AssignmentActions({ assignment, onDone }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [mode, setMode] = useState(null); // 'decline' | null
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState('RESPONDING');
  const [note, setNote] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function respond(decision) {
    if (decision === 'DECLINE' && !reason.trim()) { setErr(t('errors.required')); return; }
    setBusy(true); setErr('');
    try {
      await post(`/assignments/${assignment.id}/respond`, { decision, reason: reason.trim() || undefined });
      toast.success(t('common.saved'));
      onDone?.();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }

  async function sendProgress(e) {
    e.preventDefault();
    if (['RESOLVED', 'ON_HOLD', 'UNABLE_TO_RESOLVE'].includes(status) && !note.trim()) { setErr(t('errors.required')); return; }
    setBusy(true); setErr('');
    try {
      const fd = new FormData();
      fd.append('status', status);
      if (note.trim()) fd.append('note', note.trim());
      fd.append('isPublic', String(isPublic));
      files.forEach((f) => fd.append('evidence', f));
      await post(`/assignments/${assignment.id}/progress`, fd);
      toast.success(t('common.saved'));
      setNote(''); setFiles([]);
      onDone?.();
    } catch (e2) { setErr(errorMessage(e2)); } finally { setBusy(false); }
  }

  function pickFiles(e) {
    const list = [...e.target.files].slice(0, 5);
    const bad = list.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
    if (bad) { setErr(t('report.tooLarge', { name: bad.name })); return; }
    setErr(''); setFiles(list);
  }

  if (assignment.status === 'PENDING') {
    return (
      <div className="space-y-3">
        {mode === 'decline' ? (
          <>
            <Field label={t('team.declineReason')} required error={err}>
              {(a) => <textarea className="field" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} {...a} />}
            </Field>
            <div className="flex gap-2">
              <button className="btn btn-danger" disabled={busy} onClick={() => respond('DECLINE')}><X className="h-5 w-5" aria-hidden="true" />{t('team.decline')}</button>
              <button className="btn btn-secondary" onClick={() => { setMode(null); setErr(''); }}>{t('common.cancel')}</button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" disabled={busy} onClick={() => respond('ACCEPT')}><Check className="h-5 w-5" aria-hidden="true" />{t('team.accept')}</button>
            <button className="btn btn-secondary" onClick={() => setMode('decline')}>{t('team.decline')}</button>
          </div>
        )}
        {err && mode !== 'decline' && <p className="err" role="alert">{err}</p>}
      </div>
    );
  }

  if (!['ACCEPTED', 'RESPONDING', 'ON_HOLD'].includes(assignment.status)) return null;

  const options = [['RESPONDING', 'team.startResponding'], ['ON_HOLD', 'team.markPending'], ['RESOLVED', 'team.markResolved'], ['UNABLE_TO_RESOLVE', 'team.markUnable']];
  return (
    <form onSubmit={sendProgress} className="space-y-3">
      <fieldset>
        <legend className="label">{t('team.progress')}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map(([v, k]) => (
            <label key={v} className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-2 font-bold ${status === v ? 'border-primary bg-primary/10' : 'border-line'}`}>
              <input type="radio" name={`st-${assignment.id}`} className="h-5 w-5 accent-[rgb(var(--primary))]" checked={status === v} onChange={() => setStatus(v)} />{t(k)}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t('team.progressNote')} optional={status === 'RESPONDING'}>
        {(a) => <textarea className="field" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} {...a} />}
      </Field>
      <Field label={t('team.evidence')} optional>
        {(a) => <input type="file" className="field" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={pickFiles} {...a} />}
      </Field>
      {files.length > 0 && <p className="help"><Upload className="me-1 inline h-4 w-4" aria-hidden="true" />{files.map((f) => f.name).join(', ')}</p>}
      <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
        <input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />{t('team.shareWithReporter')}
      </label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? t('common.loading') : t('common.submit')}</button>
    </form>
  );
}
