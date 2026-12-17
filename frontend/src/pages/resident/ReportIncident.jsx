import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Crosshair, MapPin, Mic, Square, Trash2, Sparkles, CheckCircle2, AlertTriangle, ImagePlus } from 'lucide-react';
import { get, post, errorMessage, fieldErrors } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { categoryName } from '../../i18n';
import { SUBCITIES } from '../../constants/colors';
import { Field, Spinner, ErrorState, PageHeader } from '../../components/ui';
import LocationPicker from '../../components/LocationPicker';
import DictateButton from '../../components/VoiceInput';
import SpeakButton from '../../components/SpeakButton';
import { useOutletContext } from 'react-router-dom';

const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function Section({ title, children }) {
  return (
    <section className="card space-y-4 p-5">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default function ReportIncident() {
  const { t, i18n } = useTranslation();
  const { config } = useOutletContext() || {};
  const cats = useFetch(() => get('/public/categories'), []);
  const max = config?.maxUploadMB || { image: 10, video: 50, audio: 10 };

  const [f, setF] = useState({ title: '', categoryId: '', description: '', occurredAt: nowLocal(), address: '', neighborhood: '', anonymous: false });
  const [loc, setLoc] = useState(null);
  const [locSource, setLocSource] = useState('MANUAL');
  const [accuracy, setAccuracy] = useState(null);
  const [locMsg, setLocMsg] = useState('');
  const [locating, setLocating] = useState(false);
  const [images, setImages] = useState([]);
  const [videos, setVideos] = useState([]);
  const [audio, setAudio] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recErr, setRecErr] = useState('');
  const [dupes, setDupes] = useState([]);
  const [suggestMsg, setSuggestMsg] = useState('');
  const [errs, setErrs] = useState({});
  const [formErr, setFormErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  function useGps() {
    if (!navigator.geolocation) { setLocMsg(t('report.locationDenied')); return; }
    setLocating(true); setLocMsg('');
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc({ latitude: p.coords.latitude, longitude: p.coords.longitude }); setLocSource('GPS'); setAccuracy(Math.round(p.coords.accuracy)); setLocating(false); },
      () => { setLocating(false); setLocMsg(t('report.locationDenied')); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  }
  const onPick = (p) => { setLoc(p); setLocSource('MANUAL'); setAccuracy(null); };

  // Look for similar nearby reports once place + category are known
  useEffect(() => {
    if (!loc || !f.categoryId) { setDupes([]); return undefined; }
    const id = setTimeout(() => post('/incidents/duplicates', { latitude: loc.latitude, longitude: loc.longitude, categoryId: f.categoryId }).then(setDupes).catch(() => setDupes([])), 500);
    return () => clearTimeout(id);
  }, [loc?.latitude, loc?.longitude, f.categoryId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function suggest() {
    setSuggestMsg('');
    try {
      const r = await post('/incidents/suggest-category', { text: `${f.title}. ${f.description}`, language: i18n.language });
      const c = cats.data?.find((x) => x.id === r.categoryId);
      if (c) { setF((s) => ({ ...s, categoryId: c.id })); setSuggestMsg(t('report.suggested', { name: categoryName(c, i18n.language) })); } else setSuggestMsg(t('report.noSuggestion'));
    } catch (e) { setSuggestMsg(errorMessage(e)); }
  }

  function addFiles(kind, list) {
    const limit = kind === 'image' ? max.image : max.video;
    const cap = kind === 'image' ? 6 : 2;
    const ok = [];
    for (const file of list) {
      if (file.size > limit * 1024 * 1024) { setErrs((e) => ({ ...e, files: t('report.tooLarge', { name: file.name }) })); continue; }
      ok.push(file);
    }
    setErrs((e) => (ok.length === list.length ? { ...e, files: undefined } : e));
    (kind === 'image' ? setImages : setVideos)((cur) => [...cur, ...ok].slice(0, cap));
  }

  async function startRec() {
    setRecErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const type = r.mimeType || 'audio/webm';
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        setAudio(new File(chunks.current, `voice.${ext}`, { type }));
        setRecording(false);
      };
      r.start(); recorder.current = r; setRecording(true);
    } catch { setRecErr(t('report.micDenied')); }
  }
  const stopRec = () => recorder.current?.stop();
  const audioUrl = useRef(null);
  useEffect(() => { audioUrl.current = audio ? URL.createObjectURL(audio) : null; return () => audioUrl.current && URL.revokeObjectURL(audioUrl.current); }, [audio]);

  async function submit(e) {
    e.preventDefault();
    const local = {};
    if (f.title.trim().length < 3) local.title = t('errors.required');
    if (!f.categoryId) local.categoryId = t('errors.required');
    if (f.description.trim().length < 10) local.description = t('errors.required');
    if (!loc) local.location = t('report.locationMissing');
    setErrs(local); setFormErr('');
    if (Object.keys(local).length) { document.getElementById('report-form')?.querySelector('[aria-invalid="true"]')?.focus(); return; }

    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', f.title.trim());
      fd.append('categoryId', f.categoryId);
      fd.append('description', f.description.trim());
      fd.append('occurredAt', new Date(f.occurredAt).toISOString());
      fd.append('latitude', loc.latitude); fd.append('longitude', loc.longitude);
      fd.append('locationSource', locSource);
      if (accuracy) fd.append('accuracyM', accuracy);
      if (f.address.trim()) fd.append('address', f.address.trim());
      if (f.neighborhood) fd.append('neighborhood', f.neighborhood);
      fd.append('anonymous', String(f.anonymous));
      fd.append('language', i18n.language);
      images.forEach((x) => fd.append('images', x));
      videos.forEach((x) => fd.append('videos', x));
      if (audio) fd.append('audio', audio);
      setDone(await post('/incidents', fd));
    } catch (e2) {
      setErrs((x) => ({ ...x, ...fieldErrors(e2) }));
      setFormErr(errorMessage(e2));
    } finally { setBusy(false); }
  }

  if (cats.loading) return <Spinner />;
  if (cats.error) return <ErrorState message={cats.error} onRetry={cats.reload} />;

  if (done) {
    return (
      <div className="card mx-auto max-w-xl space-y-4 p-6 text-center" role="status">
        <CheckCircle2 className="mx-auto h-14 w-14 text-success" aria-hidden="true" />
        <h1 className="text-2xl font-bold">{t('report.success')}</h1>
        <p>{t('report.successHelp', { code: done.referenceCode })}</p>
        <SpeakButton text={t('report.successHelp', { code: done.referenceCode })} />
        <div className="flex flex-wrap justify-center gap-3">
          <Link className="btn btn-primary" to={`/incidents/${done.id}`}>{t('report.trackIt')}</Link>
          <button className="btn btn-secondary" onClick={() => window.location.reload()}>{t('report.reportAnother')}</button>
        </div>
      </div>
    );
  }

  return (
    <form id="report-form" onSubmit={submit} className="mx-auto max-w-3xl space-y-6" noValidate>
      <PageHeader title={t('report.title')} />
      <div className="flex items-start gap-3 rounded-lg border-2 border-emergency bg-emergency/10 p-4" role="note">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-emergency" aria-hidden="true" />
        <p className="font-bold">{t('report.urgentNotice')}</p>
      </div>
      {formErr && <p className="err rounded-md border border-emergency p-3" role="alert">{formErr}</p>}

      <Section title={`1. ${t('report.what')}`}>
        <Field label={t('report.titleField')} required error={errs.title}>
          {(a) => <input className="field" maxLength={120} value={f.title} onChange={set('title')} placeholder={t('report.titlePlaceholder')} {...a} />}
        </Field>
        <Field label={t('report.description')} required help={t('report.descriptionHelp')} error={errs.description}>
          {(a) => <textarea className="field" rows={5} maxLength={4000} value={f.description} onChange={set('description')} {...a} />}
        </Field>
        <DictateButton onText={(txt) => setF((s) => ({ ...s, description: `${s.description} ${txt}`.trim() }))} />
        <Field label={t('report.categoryField')} required error={errs.categoryId}>
          {(a) => (
            <select className="field" value={f.categoryId} onChange={set('categoryId')} {...a}>
              <option value="">{t('report.chooseCategory')}</option>
              {cats.data.map((c) => <option key={c.id} value={c.id}>{categoryName(c, i18n.language)}</option>)}
            </select>
          )}
        </Field>
        <div>
          <button type="button" className="btn btn-secondary" onClick={suggest} disabled={f.description.trim().length < 5}><Sparkles className="h-5 w-5" aria-hidden="true" />{t('report.suggest')}</button>
          {suggestMsg && <p className="help" role="status">{suggestMsg}</p>}
        </div>
        <Field label={t('report.dateTime')} required>
          {(a) => <input className="field" type="datetime-local" max={nowLocal()} value={f.occurredAt} onChange={set('occurredAt')} {...a} />}
        </Field>
      </Section>

      <Section title={`2. ${t('report.where')}`}>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={useGps} disabled={locating}><Crosshair className="h-5 w-5" aria-hidden="true" />{locating ? t('report.locating') : t('report.useMyLocation')}</button>
          <span className="btn btn-secondary pointer-events-none"><MapPin className="h-5 w-5" aria-hidden="true" />{t('report.pickOnMap')}</span>
        </div>
        {locMsg && <p className="err" role="alert">{locMsg}</p>}
        <LocationPicker value={loc} onChange={onPick} label={t('report.pickOnMap')} />
        <p className="help">{t('report.mapHelp')}</p>
        {loc && <p className="font-bold" role="status"><CheckCircle2 className="me-1 inline h-5 w-5 text-success" aria-hidden="true" />{t('report.locationSet')}: {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}{accuracy ? ` · ${t('report.accuracy', { m: accuracy })}` : ''}</p>}
        {errs.location && <p className="err" role="alert">{errs.location}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('report.address')} optional>{(a) => <input className="field" maxLength={250} value={f.address} onChange={set('address')} {...a} />}</Field>
          <Field label={t('report.neighborhoodField')} optional>
            {(a) => <select className="field" value={f.neighborhood} onChange={set('neighborhood')} {...a}><option value="" />{SUBCITIES.map((s) => <option key={s}>{s}</option>)}</select>}
          </Field>
        </div>
        {dupes.length > 0 && (
          <div className="rounded-lg border-2 border-warning bg-warning/10 p-4" role="status">
            <p className="font-bold">{t('report.duplicates')}</p>
            <p className="text-sm">{t('report.duplicatesHelp')}</p>
            <ul className="mt-2 list-disc ps-5 text-sm">{dupes.map((d) => <li key={d.id}>{categoryName(d.category, i18n.language)} · {t(`status.${d.status}`)} · {t('report.metersAway', { m: d.distanceM })}</li>)}</ul>
          </div>
        )}
      </Section>

      <Section title={`3. ${t('report.evidence')}`}>
        <p className="help">{t('report.fileLimits', { img: max.image, vid: max.video })} {t('report.safetyPhoto')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('report.images')} optional>
            {(a) => <input type="file" className="field" multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => { addFiles('image', [...e.target.files]); e.target.value = ''; }} {...a} />}
          </Field>
          <Field label={t('report.videos')} optional>
            {(a) => <input type="file" className="field" multiple accept="video/mp4,video/webm,video/quicktime" onChange={(e) => { addFiles('video', [...e.target.files]); e.target.value = ''; }} {...a} />}
          </Field>
        </div>
        {errs.files && <p className="err" role="alert">{errs.files}</p>}
        {(images.length > 0 || videos.length > 0) && (
          <ul className="space-y-1">
            {[...images.map((x) => ['i', x]), ...videos.map((x) => ['v', x])].map(([k, file]) => (
              <li key={`${k}${file.name}${file.size}`} className="flex items-center gap-2"><ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{file.name}</span>
                <button type="button" className="btn btn-ghost !min-h-0 p-2" onClick={() => (k === 'i' ? setImages : setVideos)((c) => c.filter((x) => x !== file))} aria-label={t('report.remove', { name: file.name })}><Trash2 className="h-4 w-4" /></button></li>
            ))}
          </ul>
        )}
        <div>
          <p className="label">{t('report.voiceNote')} <span className="font-normal text-muted">({t('common.optional')})</span></p>
          {!audio ? (
            <button type="button" className={`btn ${recording ? 'btn-danger' : 'btn-secondary'}`} onClick={recording ? stopRec : startRec} disabled={!navigator.mediaDevices}>
              {recording ? <Square className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}{recording ? t('report.stopRecording') : t('report.recordVoice')}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <audio controls src={audioUrl.current} aria-label={t('report.voiceNote')} />
              <button type="button" className="btn btn-secondary" onClick={() => setAudio(null)}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('report.removeVoice')}</button>
            </div>
          )}
          {recording && <p className="help" role="status">{t('report.recording')}</p>}
          {recErr && <p className="err" role="alert">{recErr}</p>}
        </div>
      </Section>

      <label className="card flex cursor-pointer items-start gap-3 p-4">
        <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-[rgb(var(--primary))]" checked={f.anonymous} onChange={set('anonymous')} />
        <span><span className="font-bold">{t('report.anonymous')}</span><span className="help block">{t('report.anonymousHelp')}</span></span>
      </label>

      <button className="btn btn-primary w-full !py-4 text-lg" disabled={busy}>{busy ? t('report.sending') : t('report.send')}</button>
    </form>
  );
}
