import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from './Spinner';

/** Redirects guests to /login, incomplete Google accounts to /complete-profile, and wrong roles to their home page. */
export default function ProtectedRoute({ role }: { role?: string }) {
  const { authUser, profile, loading, needsOnboarding } = useAuth();
  if (loading) return <Spinner label="Checking your session…" />;
  if (!authUser) return <Navigate to="/login" replace />;
  if (needsOnboarding || !profile) return <Navigate to="/complete-profile" replace />;
  if (role && profile.role !== role) {
    return <Navigate to={profile.role === 'adviser' ? '/adviser' : '/dashboard'} replace />;
  }
  return <Outlet />;
}
