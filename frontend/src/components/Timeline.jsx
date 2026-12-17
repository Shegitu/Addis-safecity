import { useTranslation } from 'react-i18next';
import { StatusBadge } from './Badges';
import { formatDate } from '../services/api';

export default function Timeline({ history = [] }) {
  const { t, i18n } = useTranslation();
  return (
    <ol className="space-y-4 border-s-2 border-line ps-5">
      {history.map((h) => (
        <li key={h.id} className="relative">
          <span className="absolute -start-[1.7rem] top-1.5 h-3 w-3 rounded-full bg-primary" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-2">
            {h.fromStatus && h.fromStatus !== h.toStatus && <><StatusBadge status={h.fromStatus} /><span aria-hidden="true">→</span></>}
            <StatusBadge status={h.toStatus} />
          </div>
          <p className="mt-1 text-sm text-muted">
            {formatDate(h.createdAt, i18n.language)}
            {h.changedBy && ` · ${h.changedBy.name ? h.changedBy.name + ' (' : ''}${t(`roles.${h.changedBy.role}`)}${h.changedBy.name ? ')' : ''}`}
          </p>
          {h.note && <p className="mt-1">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}
