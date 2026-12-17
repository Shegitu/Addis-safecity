import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import { PageHeader } from '../../components/ui';
import Analytics from '../admin/Analytics';

export default function AuthorityDashboard() {
  const { t } = useTranslation();
  return (
    <div>
      <PageHeader title={t('authority.title')} />
      <p className="card mb-5 flex items-start gap-3 p-4"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-secondary" aria-hidden="true" />{t('authority.privacyNote')}</p>
      <Analytics showMap />
    </div>
  );
}
