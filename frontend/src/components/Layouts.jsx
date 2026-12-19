import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck, LayoutDashboard, FilePlus2, ListChecks, Map as MapIcon, Bell, HelpCircle, Settings, LogOut, Menu, X,
  Inbox, Users, UsersRound, Tags, BarChart3, ScrollText, Languages, Building, ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LanguageSelector from './LanguageSelector';
import { A11yMenu, ThemeToggle } from './A11yMenu';
import NotificationBell from './NotificationBell';
import EmergencyBanner, { usePublicConfig } from './EmergencyBanner';
import Chatbot from './Chatbot';
import { RoleBadge } from './Badges';

const NAV = {
  RESIDENT: [
    ['/app', 'nav.dashboard', LayoutDashboard, true],
    ['/app/report', 'nav.report', FilePlus2],
    ['/app/reports', 'nav.myReports', ListChecks],
    ['/map', 'nav.map', MapIcon],
    ['/notifications', 'nav.notifications', Bell],
    ['/faq', 'nav.faq', HelpCircle],
    ['/settings', 'nav.settings', Settings],
  ],
  ADMIN: [
    ['/admin', 'nav.dashboard', LayoutDashboard, true],
    ['/admin/incidents', 'nav.incidents', Inbox],
    ['/map', 'nav.map', MapIcon],
    ['/admin/analytics', 'nav.analytics', BarChart3],
    ['/admin/users', 'nav.users', Users],
    ['/admin/teams', 'nav.teams', UsersRound],
    ['/admin/categories', 'nav.categories', Tags],
    ['/admin/content', 'nav.content', Languages],
    ['/admin/audit', 'nav.audit', ScrollText],
    ['/notifications', 'nav.notifications', Bell],
    ['/settings', 'nav.settings', Settings],
  ],
  TEAM: [
    ['/team', 'nav.assignments', ClipboardList, true],
    ['/map', 'nav.map', MapIcon],
    ['/notifications', 'nav.notifications', Bell],
    ['/faq', 'nav.faq', HelpCircle],
    ['/settings', 'nav.settings', Settings],
  ],
  AUTHORITY: [
    ['/authority', 'nav.cityOverview', Building, true],
    ['/map', 'nav.map', MapIcon],
    ['/notifications', 'nav.notifications', Bell],
    ['/faq', 'nav.faq', HelpCircle],
    ['/settings', 'nav.settings', Settings],
  ],
};

function Logo() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="flex items-center gap-2 font-bold" aria-label={t('app.name')}>
      <ShieldCheck className="h-8 w-8 text-primary" aria-hidden="true" />
      <span className="text-lg leading-tight">{t('app.name')}</span>
    </Link>
  );
}

function SkipLink() {
  const { t } = useTranslation();
  return <a href="#main" className="sr-only z-[3000] rounded bg-primary px-4 py-2 font-bold text-onprimary focus:not-sr-only focus:fixed focus:start-2 focus:top-2">{t('app.skip')}</a>;
}

export function AppLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const config = usePublicConfig();
  const items = NAV[user.role] || [];
  const enabledLangs = config?.languages?.map((l) => l.code);

  const link = ([to, key, Icon, end]) => (
    <li key={to}>
      <NavLink to={to} end={end} onClick={() => setOpen(false)}
        className={({ isActive }) => `flex min-h-[44px] items-center gap-3 rounded-md px-3 py-2 font-bold ${isActive ? 'bg-primary text-onprimary' : 'hover:bg-fg/10'}`}>
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />{t(key)}
      </NavLink>
    </li>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <EmergencyBanner config={config} />
      <header className="sticky top-0 z-[1000] border-b border-line bg-surface">
        <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
          <button className="btn btn-secondary !px-3 lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="side-nav" aria-label={t('nav.menu')}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Logo />
          <div className="ms-auto flex items-center gap-2">
            <LanguageSelector enabled={enabledLangs} />
            <A11yMenu />
            <ThemeToggle />
            <NotificationBell />
          </div>
        </div>
      </header>
      <div className="flex flex-1">
        <aside id="side-nav" className={`${open ? 'block' : 'hidden'} fixed inset-x-0 top-[4.5rem] bottom-0 z-[900] overflow-y-auto border-e border-line bg-surface p-3 lg:sticky lg:top-[4.5rem] lg:block lg:h-[calc(100vh-4.5rem)] lg:w-64 lg:shrink-0 lg:inset-x-auto`}>
          <nav aria-label={t('nav.main')}>
            <ul className="space-y-1">{items.map(link)}</ul>
          </nav>
          <div className="mt-6 space-y-2 border-t border-line pt-4">
            <p className="truncate font-bold">{user.name}</p>
            <RoleBadge role={user.role} />
            <button className="btn btn-secondary w-full" onClick={async () => { await logout(); navigate('/'); }}><LogOut className="h-5 w-5" aria-hidden="true" />{t('nav.logout')}</button>
          </div>
        </aside>
        <main id="main" tabIndex={-1} className="page-enter min-w-0 flex-1 p-4 outline-none sm:p-6">
          <div className="mx-auto max-w-6xl"><Outlet context={{ config }} /></div>
        </main>
      </div>
      <Chatbot />
    </div>
  );
}

export function PublicLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const config = usePublicConfig();
  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <EmergencyBanner config={config} />
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <Logo />
          <div className="ms-auto flex flex-wrap items-center gap-2">
            <LanguageSelector enabled={config?.languages?.map((l) => l.code)} />
            <A11yMenu />
            <ThemeToggle />
            {user
              ? <Link className="btn btn-primary" to="/">{t('nav.dashboard')}</Link>
              : <><Link className="btn btn-secondary" to="/login">{t('nav.login')}</Link><Link className="btn btn-primary" to="/register">{t('nav.register')}</Link></>}
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6"><Outlet context={{ config }} /></main>
      <footer className="border-t border-line px-4 py-6 text-center text-sm text-muted">
        <p>{t('app.name')} · {t('app.tagline')}</p>
        <p className="mt-1">{t('emergency.notDispatch')}</p>
      </footer>
      <Chatbot />
    </div>
  );
}

// Pages like /faq work both signed in and signed out
export function Shell() {
  const { user } = useAuth();
  return user ? <AppLayout /> : <PublicLayout />;
}
