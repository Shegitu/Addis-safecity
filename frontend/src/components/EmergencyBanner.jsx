import { PhoneCall } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFetch } from '../hooks/useFetch';
import { get } from '../services/api';

// Fetched once; numbers come only from server config (EMERGENCY_CONTACTS). We never invent numbers.
export function usePublicConfig() {
  const { data } = useFetch(() => get('/public/config'), []);
  return data;
}

export default function EmergencyBanner({ config }) {
  const { t } = useTranslation();
  const contacts = config?.emergencyContacts || [];
  return (
    <div className="border-b-2 border-emergency bg-emergency/10 px-4 py-2 text-sm" role="note">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1">
        <PhoneCall className="h-4 w-4 shrink-0 text-emergency" aria-hidden="true" />
        <p className="font-bold">{t('emergency.banner')}</p>
        {contacts.length > 0 && (
          <ul className="flex flex-wrap gap-x-3" aria-label={t('emergency.contacts')}>
            {contacts.map((c) => <li key={c.name}>{c.name}: <a className="link" href={`tel:${c.number.replace(/\s/g, '')}`}>{c.number}</a></li>)}
          </ul>
        )}
      </div>
    </div>
  );
}
