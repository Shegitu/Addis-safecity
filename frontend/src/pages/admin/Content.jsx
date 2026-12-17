import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Info } from 'lucide-react';
import { get, post, put, patch, del, errorMessage } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Spinner, ErrorState, Modal, Field } from '../../components/ui';

function FaqForm({ faq, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [f, setF] = useState({ questionEn: '', answerEn: '', questionAm: '', answerAm: '', questionOm: '', answerOm: '', questionTi: '', answerTi: '', sortOrder: 99, isActive: true, ...(faq || {}) });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setErr('');
    const body = { ...Object.fromEntries(['questionEn', 'answerEn', 'questionAm', 'answerAm', 'questionOm', 'answerOm', 'questionTi', 'answerTi'].map((k) => [k, f[k] || (k.endsWith('En') ? '' : null)])), sortOrder: Number(f.sortOrder), isActive: f.isActive };
    try { if (faq) await put(`/admin/faqs/${faq.id}`, body); else await post('/admin/faqs', body); toast.success(t('common.saved')); onSaved(); } catch (e2) { setErr(errorMessage(e2)); }
  }
  return (
    <Modal title={faq ? faq.questionEn : t('admin.newFaq')} onClose={onClose} wide>
      <form className="space-y-4" onSubmit={submit}>
        {err && <p className="err" role="alert">{err}</p>}
        {[['En', 'English', 'en'], ['Am', 'አማርኛ', 'am'], ['Om', 'Afaan Oromoo', 'om'], ['Ti', 'ትግርኛ', 'ti']].map(([k, name, lang]) => (
          <fieldset key={k} className="space-y-2 rounded-md border border-line p-3"><legend className="px-1 font-bold">{name}</legend>
            <Field label={t('admin.question')} required={k === 'En'}>{(a) => <input className="field" lang={lang} required={k === 'En'} value={f[`question${k}`] || ''} onChange={set(`question${k}`)} {...a} />}</Field>
            <Field label={t('admin.answer')} required={k === 'En'}>{(a) => <textarea className="field" lang={lang} rows={3} required={k === 'En'} value={f[`answer${k}`] || ''} onChange={set(`answer${k}`)} {...a} />}</Field>
          </fieldset>
        ))}
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />{t('common.active')}</label>
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={onClose}>{t('common.cancel')}</button><button className="btn btn-primary">{t('common.save')}</button></div>
      </form>
    </Modal>
  );
}

export default function Content() {
  const { t } = useTranslation();
  const toast = useToast();
  const [edit, setEdit] = useState(undefined);
  const langs = useFetch(() => get('/admin/languages'), []);
  const faqs = useFetch(() => get('/admin/faqs'), []);

  const toggle = async (l) => { try { await patch(`/admin/languages/${l.code}`, { isActive: !l.isActive }); langs.reload({ silent: true }); } catch (e) { toast.error(errorMessage(e)); } };
  const remove = async (f) => { if (!confirm(`${t('common.delete')}: ${f.questionEn}?`)) return; try { await del(`/admin/faqs/${f.id}`); faqs.reload({ silent: true }); } catch (e) { toast.error(errorMessage(e)); } };

  return (
    <div className="space-y-8">
      <PageHeader title={t('nav.content')} />
      <section aria-labelledby="lg">
        <h2 id="lg" className="mb-3 text-xl font-bold">{t('admin.languages')}</h2>
        <p className="card mb-3 flex items-start gap-3 p-3 text-sm"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('admin.translationReview')}</p>
        {langs.loading ? <Spinner /> : langs.error ? <ErrorState message={langs.error} onRetry={langs.reload} /> : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{langs.data.map((l) => (
            <li key={l.code} className="card flex items-center justify-between gap-3 p-3"><span lang={l.code} className="font-bold">{l.nativeName}</span>
              <label className="flex cursor-pointer items-center gap-2"><span className="sr-only">{l.name}</span><input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={l.isActive} disabled={l.code === 'en'} onChange={() => toggle(l)} /></label></li>))}</ul>
        )}
      </section>
      <section aria-labelledby="fq">
        <div className="mb-3 flex items-center justify-between"><h2 id="fq" className="text-xl font-bold">{t('nav.faq')}</h2><button className="btn btn-primary" onClick={() => setEdit(null)}><Plus className="h-5 w-5" aria-hidden="true" />{t('admin.newFaq')}</button></div>
        {faqs.loading ? <Spinner /> : faqs.error ? <ErrorState message={faqs.error} onRetry={faqs.reload} /> : (
          <ul className="space-y-2">{faqs.data.map((f) => (
            <li key={f.id} className="card flex flex-wrap items-center gap-3 p-3"><span className="min-w-0 flex-1 font-bold">{f.questionEn}{!f.isActive && <span className="ms-2 text-sm font-normal text-muted">({t('common.inactive')})</span>}</span>
              <button className="btn btn-secondary !min-h-0 py-1.5" onClick={() => setEdit(f)}>{t('common.edit')}</button><button className="btn btn-secondary !min-h-0 py-1.5" onClick={() => remove(f)}>{t('common.delete')}</button></li>))}</ul>
        )}
      </section>
      {edit !== undefined && <FaqForm faq={edit} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); faqs.reload({ silent: true }); }} />}
    </div>
  );
}
