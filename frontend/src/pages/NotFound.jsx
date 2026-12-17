import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="py-16 text-center">
      <p className="text-6xl font-bold text-primary" aria-hidden="true">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t('errors.notFound')}</h1>
      <Link to="/" className="btn btn-primary mt-6">{t('errors.backHome')}</Link>
    </div>
  );
}
