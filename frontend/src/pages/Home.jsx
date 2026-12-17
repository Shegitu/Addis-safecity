import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PenLine, MapPin, Camera, BellRing, ArrowRight } from 'lucide-react';
import { useAuth, homePath } from '../context/AuthContext';

export default function Home() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to={homePath(user.role)} replace />;

  const steps = [
    [PenLine, 'home.step1', 'home.step1d'], [MapPin, 'home.step2', 'home.step2d'],
    [Camera, 'home.step3', 'home.step3d'], [BellRing, 'home.step4', 'home.step4d'],
  ];
  return (
    <div className="space-y-12">
      <section className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl">{t('app.tagline')}</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">{t('home.lead')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/register" className="btn btn-primary !px-6 text-lg">{t('nav.report')}<ArrowRight className="h-5 w-5 rtl:rotate-180" aria-hidden="true" /></Link>
            <Link to="/login" className="btn btn-secondary !px-6 text-lg">{t('nav.login')}</Link>
          </div>
          <p className="mt-4 max-w-xl text-sm text-muted">{t('emergency.notDispatch')}</p>
        </div>
        {/* Status ribbon: shows the lifecycle a report moves through */}
        <div className="card p-5" aria-hidden="true">
          {['SUBMITTED', 'VERIFIED', 'ASSIGNED', 'RESPONDING', 'RESOLVED'].map((s, i, a) => (
            <div key={s} className="flex items-stretch gap-3">
              <div className="flex flex-col items-center">
                <span className="h-4 w-4 rounded-full border-4 border-primary bg-surface" />
                {i < a.length - 1 && <span className="w-0.5 flex-1 bg-line" />}
              </div>
              <p className="pb-5 font-bold">{t(`status.${s}`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="mb-4 text-2xl font-bold">{t('home.how')}</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([Icon, title, desc]) => (
            <li key={title} className="card p-4">
              <Icon className="h-7 w-7 text-secondary" aria-hidden="true" />
              <h3 className="mt-3 text-lg font-bold">{t(title)}</h3>
              <p className="mt-1 text-muted">{t(desc)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
