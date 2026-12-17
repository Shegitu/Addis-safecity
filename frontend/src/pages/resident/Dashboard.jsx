import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FilePlus2, ArrowRight, Bell } from 'lucide-react';
import { get, getPage } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { useIncidentEvents, useNotifications, notificationText } from '../../context/NotificationContext';
import { PageHeader, Spinner, ErrorState, EmptyState } from '../../components/ui';
import IncidentRow from '../../components/IncidentRow';
import IncidentMap, { MapLegend } from '../../components/IncidentMap';
import { formatDate } from '../../services/api';

export default function ResidentDashboard() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { items } = useNotifications();
  const mine = useFetch(() => getPage('/incidents', { limit: 5 }), []);
  const map = useFetch(() => get('/incidents/map'), []);
  const cats = useFetch(() => get('/public/categories'), []);
  useIncidentEvents(() => { mine.reload({ silent: true }); map.reload({ silent: true }); });

  return (
    <div className="space-y-8">
      <PageHeader title={t('dash.welcome', { name: user.name.split(' ')[0] })} />

      <Link to="/app/report" className="card flex items-center gap-4 border-2 border-primary bg-primary/10 p-5 hover:bg-primary/15">
        <FilePlus2 className="h-12 w-12 shrink-0 text-primary" aria-hidden="true" />
        <span className="flex-1"><span className="block text-2xl font-bold">{t('dash.quickReport')}</span><span className="text-muted">{t('dash.quickReportHelp')}</span></span>
        <ArrowRight className="h-6 w-6 rtl:rotate-180" aria-hidden="true" />
      </Link>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="my">
          <div className="mb-3 flex items-center justify-between"><h2 id="my" className="text-xl font-bold">{t('dash.myReports')}</h2><Link className="link" to="/app/reports">{t('dash.viewAll')}</Link></div>
          {mine.loading ? <Spinner /> : mine.error ? <ErrorState message={mine.error} onRetry={mine.reload} /> :
            mine.data.data.length === 0 ? <div className="card"><EmptyState title={t('dash.myReports')}>{t('dash.noReports')}</EmptyState></div> :
            <ul className="space-y-3">{mine.data.data.map((i) => <IncidentRow key={i.id} incident={i} />)}</ul>}
        </section>

        <section aria-labelledby="upd">
          <div className="mb-3 flex items-center justify-between"><h2 id="upd" className="text-xl font-bold">{t('dash.recent')}</h2><Link className="link" to="/notifications">{t('dash.viewAll')}</Link></div>
          {items.length === 0 ? <div className="card"><EmptyState icon={Bell}>{t('dash.noUpdates')}</EmptyState></div> : (
            <ul className="card divide-y divide-line">
              {items.slice(0, 5).map((n) => (
                <li key={n.id} className="p-3">
                  <Link to={n.incidentId ? `/incidents/${n.incidentId}` : '/notifications'} className="block hover:underline">
                    <p className={n.readAt ? '' : 'font-bold'}>{notificationText(t, n)}</p>
                    <p className="text-sm text-muted">{formatDate(n.createdAt, i18n.language)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="comm">
        <div className="mb-1 flex items-center justify-between"><h2 id="comm" className="text-xl font-bold">{t('dash.community')}</h2><Link className="link" to="/map">{t('dash.openMap')}</Link></div>
        <p className="help mb-3">{t('dash.communityHelp')}</p>
        {map.loading ? <Spinner /> : map.error ? <ErrorState message={map.error} onRetry={map.reload} /> : (
          <><IncidentMap incidents={map.data} height="22rem" />{cats.data && <MapLegend categories={cats.data} />}</>
        )}
      </section>
    </div>
  );
}
