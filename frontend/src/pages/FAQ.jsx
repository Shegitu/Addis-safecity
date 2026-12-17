import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { get } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { faqText } from '../i18n';
import { PageHeader, Spinner, ErrorState, EmptyState } from '../components/ui';
import SpeakButton from '../components/SpeakButton';

export default function FAQ() {
  const { t, i18n } = useTranslation();
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useFetch(() => get('/public/faqs'), []);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((f) => !s || `${faqText(f, 'question', i18n.language)} ${faqText(f, 'answer', i18n.language)}`.toLowerCase().includes(s));
  }, [data, q, i18n.language]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('faq.title')} />
      <label className="label" htmlFor="fq">{t('faq.search')}</label>
      <input id="fq" className="field mb-4" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : list.length === 0 ? <div className="card"><EmptyState>{t('faq.empty')}</EmptyState></div> : (
        <div className="space-y-3">
          {list.map((f) => {
            const a = faqText(f, 'answer', i18n.language);
            return (
              <details key={f.id} className="card group p-4">
                <summary className="cursor-pointer text-lg font-bold">{faqText(f, 'question', i18n.language)}</summary>
                <p className="mt-3 whitespace-pre-wrap">{a}</p>
                <div className="mt-3"><SpeakButton text={a} /></div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
