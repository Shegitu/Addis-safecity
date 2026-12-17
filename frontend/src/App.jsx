import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth, homePath } from './context/AuthContext';
import { AppLayout, PublicLayout, Shell } from './components/Layouts';
import { Spinner } from './components/ui';
import Home from './pages/Home';
import { Login, Register } from './pages/Auth';
import NotFound from './pages/NotFound';
import FAQ from './pages/FAQ';
import MapPage from './pages/MapPage';
import Notifications from './pages/Notifications';
import Settings from './pages/Settings';
import IncidentDetail from './pages/IncidentDetail';
import ResidentDashboard from './pages/resident/Dashboard';
import ReportIncident from './pages/resident/ReportIncident';
import MyReports from './pages/resident/MyReports';
import AdminDashboard from './pages/admin/Dashboard';
import AdminIncidents from './pages/admin/Incidents';
import Analytics from './pages/admin/Analytics';
import Users from './pages/admin/Users';
import Teams from './pages/admin/Teams';
import Categories from './pages/admin/Categories';
import Content from './pages/admin/Content';
import Audit from './pages/admin/Audit';
import TeamDashboard from './pages/team/Dashboard';
import AuthorityDashboard from './pages/authority/Dashboard';
import { PageHeader } from './components/ui';
import { useTranslation } from 'react-i18next';

// Requires a signed-in user, optionally with one of the given roles (server enforces this too)
function Guard({ roles, children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homePath(user.role)} replace />;
  return children;
}

function AnalyticsPage() {
  const { t } = useTranslation();
  return <div><PageHeader title={t('analytics.title')} /><Analytics /></div>;
}

export default function App() {
  const { loading } = useAuth();
  if (loading) return <Spinner />;
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<Shell />}>
        <Route path="/faq" element={<FAQ />} />
      </Route>

      <Route element={<Guard><AppLayout /></Guard>}>
        <Route path="/app" element={<Guard roles={['RESIDENT']}><ResidentDashboard /></Guard>} />
        <Route path="/app/report" element={<Guard roles={['RESIDENT']}><ReportIncident /></Guard>} />
        <Route path="/app/reports" element={<Guard roles={['RESIDENT']}><MyReports /></Guard>} />

        <Route path="/admin" element={<Guard roles={['ADMIN']}><AdminDashboard /></Guard>} />
        <Route path="/admin/incidents" element={<Guard roles={['ADMIN']}><AdminIncidents /></Guard>} />
        <Route path="/admin/analytics" element={<Guard roles={['ADMIN']}><AnalyticsPage /></Guard>} />
        <Route path="/admin/users" element={<Guard roles={['ADMIN']}><Users /></Guard>} />
        <Route path="/admin/teams" element={<Guard roles={['ADMIN']}><Teams /></Guard>} />
        <Route path="/admin/categories" element={<Guard roles={['ADMIN']}><Categories /></Guard>} />
        <Route path="/admin/content" element={<Guard roles={['ADMIN']}><Content /></Guard>} />
        <Route path="/admin/audit" element={<Guard roles={['ADMIN']}><Audit /></Guard>} />

        <Route path="/team" element={<Guard roles={['TEAM']}><TeamDashboard /></Guard>} />
        <Route path="/authority" element={<Guard roles={['AUTHORITY']}><AuthorityDashboard /></Guard>} />

        <Route path="/incidents/:id" element={<IncidentDetail />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      <Route element={<PublicLayout />}><Route path="*" element={<NotFound />} /></Route>
    </Routes>
  );
}
