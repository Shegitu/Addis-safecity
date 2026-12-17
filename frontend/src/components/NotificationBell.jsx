import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../context/NotificationContext';

export default function NotificationBell() {
  const { t } = useTranslation();
  const { unread } = useNotifications();
  return (
    <Link to="/notifications" className="btn btn-secondary relative !px-3" aria-label={`${t('nav.notifications')}${unread ? `, ${t('notifications.unread', { count: unread })}` : ''}`}>
      <Bell className="h-5 w-5" aria-hidden="true" />
      {unread > 0 && (
        <span className="absolute -end-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-emergency px-1 text-xs font-bold text-white" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
      )}
    </Link>
  );
}
