import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader, Spinner, ErrorState } from '../../components/ui';
import Analytics from './Analytics';
import { useFetch } from '../../hooks/useFetch';
import { get, formatDate } from '../../services/api';
import { StatusBadge } from '../../components/Badges';
import { useIncidentEvents } from '../../context/NotificationContext';

export default function AdminDashboard() {
  const { t, i18n } = useTranslation();
  const br = useFetch(() => get('/analytics/breakdown'), []);
  useIncidentEvents(() => br.reload({ silent: true }));
  return (
    <div className="space-y-8">
      <PageHeader title={t('nav.dashboard')}><Link className="btn btn-primary" to="/admin/incidents">{t('nav.incidents')}</Link></PageHeader>
      <Analytics showMap compact />
      <section aria-labelledby="ra">
        <h2 id="ra" className="mb-3 text-xl font-bold">{t('dash.recentActivity')}</h2>
        {br.loading && !br.data ? <Spinner /> : br.error ? <ErrorState message={br.error} onRetry={br.reload} /> : (
          <ul className="card divide-y divide-line">
            {br.data.recent.length === 0 && <li className="p-4 text-muted">{t('dash.noUpdates')}</li>}
            {br.data.recent.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-3 p-3">
                <StatusBadge status={h.toStatus} />
                <Link className="link" to={`/incidents/${h.incident.id}`}>{h.incident.referenceCode}</Link>
                <span className="min-w-0 flex-1 truncate">{h.incident.title}</span>
                <span className="text-sm text-muted">{formatDate(h.createdAt, i18n.language)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
