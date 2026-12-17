import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { get, getPage, formatDate } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { categoryName } from '../../i18n';
import { STATUSES, PRIORITIES, SUBCITIES } from '../../constants/colors';
import { PageHeader, Spinner, ErrorState, EmptyState, Pagination, Field } from '../../components/ui';
import { StatusBadge, PriorityBadge, CategoryBadge, SampleTag } from '../../components/Badges';
import { useIncidentEvents } from '../../context/NotificationContext';

export default function AdminIncidents() {
  const { t, i18n } = useTranslation();
  const [f, setF] = useState({ q: '', status: '', priority: '', categoryId: '', neighborhood: '' });
  const [page, setPage] = useState(1);
  const cats = useFetch(() => get('/public/categories'), []);
  const { data, loading, error, reload } = useFetch(() => getPage('/incidents', { ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page, limit: 20 }), [f, page]);
  useIncidentEvents(() => reload({ silent: true }));
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(1); };

  return (
    <div>
      <PageHeader title={t('nav.incidents')} />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label={t('common.search')}>{(a) => <input className="field" type="search" value={f.q} onChange={set('q')} placeholder={t('admin.searchPlaceholder')} {...a} />}</Field>
        <Field label={t('common.status')}>{(a) => <select className="field" value={f.status} onChange={set('status')} {...a}><option value="">{t('common.all')}</option>{STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}</select>}</Field>
        <Field label={t('common.priority')}>{(a) => <select className="field" value={f.priority} onChange={set('priority')} {...a}><option value="">{t('common.all')}</option>{PRIORITIES.map((s) => <option key={s} value={s}>{t(`priority.${s}`)}</option>)}</select>}</Field>
        <Field label={t('common.category')}>{(a) => <select className="field" value={f.categoryId} onChange={set('categoryId')} {...a}><option value="">{t('common.all')}</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{categoryName(c, i18n.language)}</option>)}</select>}</Field>
        <Field label={t('common.neighborhood')}>{(a) => <select className="field" value={f.neighborhood} onChange={set('neighborhood')} {...a}><option value="">{t('common.all')}</option>{SUBCITIES.map((s) => <option key={s}>{s}</option>)}</select>}</Field>
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : data.data.length === 0 ? <div className="card"><EmptyState>{t('common.noResults')}</EmptyState></div> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm">
            <thead><tr className="border-b border-line">{['incident.reference', 'common.category', 'common.status', 'common.priority', 'common.neighborhood', 'common.date'].map((k) => <th key={k} scope="col" className="p-3 text-start">{t(k)}</th>)}</tr></thead>
            <tbody>
              {data.data.map((i) => (
                <tr key={i.id} className="border-b border-line last:border-0 hover:bg-fg/5">
                  <td className="p-3"><Link className="link font-mono" to={`/incidents/${i.id}`}>{i.referenceCode}</Link><p className="max-w-xs truncate">{i.title}</p>{i.isDemo && <SampleTag />}</td>
                  <td className="p-3"><CategoryBadge category={i.category} /></td>
                  <td className="p-3"><StatusBadge status={i.status} /></td>
                  <td className="p-3"><PriorityBadge priority={i.priority} /></td>
                  <td className="p-3">{i.neighborhood || '–'}</td>
                  <td className="p-3 whitespace-nowrap">{formatDate(i.createdAt, i18n.language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}
    </div>
  );
}
