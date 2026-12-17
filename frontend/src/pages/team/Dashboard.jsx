import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Navigation, MapPin } from 'lucide-react';
import { getPage, formatDate } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useIncidentEvents } from '../../context/NotificationContext';
import { PageHeader, Spinner, ErrorState, EmptyState, StatCard } from '../../components/ui';
import { StatusBadge, PriorityBadge, CategoryBadge, AssignmentBadge } from '../../components/Badges';
import IncidentMap from '../../components/IncidentMap';
import AssignmentActions from '../../components/AssignmentActions';

const TABS = ['new', 'accepted', 'active', 'completed', 'all'];

export default function TeamDashboard() {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState('new');
  const { data, loading, error, reload } = useFetch(() => getPage('/assignments', { tab }), [tab]);
  useIncidentEvents(() => reload({ silent: true }));
  const counts = data?.meta?.counts;
  const mapItems = (data?.data || []).filter((a) => !['DECLINED', 'CANCELLED'].includes(a.status)).map((a) => a.incident);

  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.assignments')} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t('team.new')} value={counts?.new} tone="warning" />
        <StatCard label={t('team.accepted')} value={counts?.accepted} />
        <StatCard label={t('team.active')} value={counts?.active} tone="emergency" />
        <StatCard label={t('team.completed')} value={counts?.completed} tone="success" />
      </div>

      <div role="tablist" aria-label={t('nav.assignments')} className="flex flex-wrap gap-2">
        {TABS.map((k) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`btn ${tab === k ? 'btn-primary' : 'btn-secondary'}`}>{k === 'all' ? t('team.all') : t(`team.${k}`)}{counts && k !== 'all' && ` (${counts[k]})`}</button>)}
      </div>

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : data.data.length === 0 ? <div className="card"><EmptyState>{t('team.empty')}</EmptyState></div> : (
        <>
          {mapItems.length > 0 && <IncidentMap incidents={mapItems} height="18rem" />}
          <ul className="space-y-4">
            {data.data.map((a) => (
              <li key={a.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-2"><AssignmentBadge status={a.status} /><StatusBadge status={a.incident.status} /><PriorityBadge priority={a.incident.priority} /><CategoryBadge category={a.incident.category} /></div>
                <h2 className="mt-2 text-lg font-bold"><Link className="hover:underline" to={`/incidents/${a.incident.id}`}>{a.incident.title}</Link></h2>
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <span className="font-mono">{a.incident.referenceCode}</span><span>{t('team.assignedAt', { date: formatDate(a.createdAt, i18n.language) })}</span>
                  <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{a.incident.address || a.incident.neighborhood || `${a.incident.latitude.toFixed(4)}, ${a.incident.longitude.toFixed(4)}`}</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <a className="btn btn-secondary !min-h-0 py-1.5 text-sm" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${a.incident.latitude}%2C${a.incident.longitude}`}><Navigation className="h-4 w-4" aria-hidden="true" />{t('common.directions')}</a>
                  <Link className="btn btn-secondary !min-h-0 py-1.5 text-sm" to={`/incidents/${a.incident.id}`}>{t('common.details')}</Link>
                </div>
                {a.declineReason && <p className="mt-2 text-sm">{t('common.reason')}: {a.declineReason}</p>}
                {['PENDING', 'ACCEPTED', 'RESPONDING', 'ON_HOLD'].includes(a.status) && <div className="mt-4 border-t border-line pt-4"><AssignmentActions assignment={a} onDone={() => reload({ silent: true })} /></div>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
