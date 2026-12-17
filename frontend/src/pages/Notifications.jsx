import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BellRing } from 'lucide-react';
import { useNotifications, notificationText } from '../context/NotificationContext';
import { PageHeader, EmptyState } from '../components/ui';
import { formatDate, post, errorMessage } from '../services/api';
import { usePublicConfig } from '../components/EmergencyBanner';
import SpeakButton from '../components/SpeakButton';

const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };

export default function Notifications() {
  const { t, i18n } = useTranslation();
  const { items, unread, markRead, markAll } = useNotifications();
  const config = usePublicConfig();
  const [pushMsg, setPushMsg] = useState('');
  const pushPossible = config?.pushPublicKey && 'serviceWorker' in navigator && 'PushManager' in window;

  async function enablePush() {
    setPushMsg('');
    try {
      if ((await Notification.requestPermission()) !== 'granted') { setPushMsg(t('errors.forbidden')); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(config.pushPublicKey) });
      await post('/notifications/push-subscription', sub.toJSON());
      setPushMsg(t('notifications.pushOn'));
    } catch (e) { setPushMsg(errorMessage(e)); }
  }

  return (
    <div>
      <PageHeader title={t('notifications.title')}>
        {unread > 0 && <button className="btn btn-secondary" onClick={markAll}>{t('notifications.markAll')}</button>}
      </PageHeader>
      <div className="mb-4">
        {pushPossible
          ? <button className="btn btn-secondary" onClick={enablePush}><BellRing className="h-5 w-5" aria-hidden="true" />{t('notifications.enablePush')}</button>
          : config && <p className="help">{t('notifications.pushUnavailable')}</p>}
        {pushMsg && <p className="help" role="status">{pushMsg}</p>}
      </div>
      {items.length === 0 ? <div className="card"><EmptyState>{t('notifications.empty')}</EmptyState></div> : (
        <ul className="card divide-y divide-line">
          {items.map((n) => {
            const text = notificationText(t, n);
            return (
              <li key={n.id} className={`flex flex-wrap items-center gap-3 p-4 ${n.readAt ? '' : 'bg-primary/5'}`}>
                {!n.readAt && <span className="h-3 w-3 shrink-0 rounded-full bg-primary" aria-label={t('notifications.unread', { count: 1 })} />}
                <div className="min-w-0 flex-1">
                  {n.incidentId ? <Link className="font-bold hover:underline" to={`/incidents/${n.incidentId}`} onClick={() => markRead(n.id)}>{text}</Link> : <p className="font-bold">{text}</p>}
                  <p className="text-sm text-muted">{formatDate(n.createdAt, i18n.language)}</p>
                </div>
                <SpeakButton text={text} />
                {!n.readAt && <button className="btn btn-ghost !min-h-0 py-1 text-sm" onClick={() => markRead(n.id)}>{t('common.confirm')}</button>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
