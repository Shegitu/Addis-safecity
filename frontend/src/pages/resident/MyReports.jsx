import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getPage } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { STATUSES } from '../../constants/colors';
import { PageHeader, Spinner, ErrorState, EmptyState, Pagination } from '../../components/ui';
import IncidentRow from '../../components/IncidentRow';
import { useIncidentEvents } from '../../context/NotificationContext';

export default function MyReports() {
  const { t } = useTranslation();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(() => getPage('/incidents', { status: status || undefined, page, limit: 10 }), [status, page]);
  useIncidentEvents(() => reload({ silent: true }));

  return (
    <div>
      <PageHeader title={t('nav.myReports')}>
        <label className="flex items-center gap-2"><span className="font-bold">{t('common.status')}</span>
          <select className="field !w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">{t('common.all')}</option>{STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select></label>
      </PageHeader>
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> :
        data.data.length === 0 ? (
          <div className="card"><EmptyState title={t('nav.myReports')} action={<Link to="/app/report" className="btn btn-primary">{t('nav.report')}</Link>}>{status ? t('common.noResults') : t('dash.noReports')}</EmptyState></div>
        ) : (<><ul className="space-y-3">{data.data.map((i) => <IncidentRow key={i.id} incident={i} />)}</ul><Pagination meta={data.meta} onPage={setPage} /></>)}
    </div>
  );
}
