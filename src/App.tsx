import { Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Spinner from './components/Spinner';
import { useAuth } from './context/AuthContext';
import { supabaseConfigured } from './lib/supabase';
import AdviserResultsPage from './pages/AdviserResultsPage';
import AdviserTeamsPage from './pages/AdviserTeamsPage';
import AuditLogPage from './pages/AuditLogPage';
import CompleteProfilePage from './pages/CompleteProfilePage';
import DashboardPage from './pages/DashboardPage';
import EvaluatePage from './pages/EvaluatePage';
import GradeIntegrationPage from './pages/GradeIntegrationPage';
import GuidePage from './pages/GuidePage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import MyEvaluationsPage from './pages/MyEvaluationsPage';
import NotFoundPage from './pages/NotFoundPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SetupPage from './pages/SetupPage';
import TeamFormPage from './pages/TeamFormPage';
import TeamPage from './pages/TeamPage';

function HomeRedirect() {
  const { authUser, profile, loading, needsOnboarding } = useAuth();
  if (loading) return <Spinner label="Checking your session…" />;
  if (!authUser) return <Navigate to="/login" replace />;
  if (needsOnboarding || !profile) return <Navigate to="/complete-profile" replace />;
  return <Navigate to={profile.role === 'adviser' ? '/adviser' : '/dashboard'} replace />;
}

export default function App() {
  if (!supabaseConfigured) return <SetupPage />;

  return (
    <ErrorBoundary>
      <Routes>
        {/* Public landing & full-screen authentication routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/complete-profile" element={<CompleteProfilePage />} />

        <Route element={<Layout />}>
          <Route path="/workspace" element={<HomeRedirect />} />

          {/* Any signed-in user */}
          <Route element={<ProtectedRoute />}>
            <Route path="/guide" element={<GuidePage />} />
          </Route>

          {/* Students: can only ever read evaluations they authored */}
          <Route element={<ProtectedRoute role="student" />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/evaluate/:mateId" element={<EvaluatePage />} />
            <Route path="/my-evaluations" element={<MyEvaluationsPage />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          {/* Advisers: can read all results for teams they own */}
          <Route element={<ProtectedRoute role="adviser" />}>
            <Route path="/adviser" element={<AdviserResultsPage />} />
            <Route path="/adviser/grades" element={<GradeIntegrationPage />} />
            <Route path="/adviser/teams" element={<AdviserTeamsPage />} />
            <Route path="/adviser/teams/new" element={<TeamFormPage />} />
            <Route path="/adviser/teams/:code/edit" element={<TeamFormPage />} />
            <Route path="/adviser/audit-log" element={<AuditLogPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}
