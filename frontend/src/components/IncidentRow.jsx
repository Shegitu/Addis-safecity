import { Link } from 'react-router-dom';
import { MapPin, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CategoryBadge, StatusBadge, PriorityBadge, SampleTag } from './Badges';
import { formatDate } from '../services/api';

export default function IncidentRow({ incident, to }) {
  const { i18n } = useTranslation();
  return (
    <li>
      <Link to={to || `/incidents/${incident.id}`} className="card block p-4 hover:border-primary">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={incident.status} />
          <PriorityBadge priority={incident.priority} />
          <CategoryBadge category={incident.category} />
          {incident.isDemo && <SampleTag />}
        </div>
        <p className="mt-2 text-lg font-bold">{incident.title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="font-mono">{incident.referenceCode}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />{formatDate(incident.createdAt, i18n.language)}</span>
          {(incident.neighborhood || incident.address) && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{incident.neighborhood || incident.address}</span>}
        </p>
      </Link>
    </li>
  );
}
