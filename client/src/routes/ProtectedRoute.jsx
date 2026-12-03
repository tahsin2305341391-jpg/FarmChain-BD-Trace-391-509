import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui';

/** Requires a logged-in user. Redirects to /login and returns afterwards. */
export function RequireAuth() {
  const { isAuthenticated, initialising } = useAuth();
  const location = useLocation();
  if (initialising) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

/** Restricts a route to specific roles; other roles see a 403 screen. */
export function RequireRole({ roles, children }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/app/forbidden" replace />;
  return children ?? <Outlet />;
}

/** For /login and /register: logged-in users go straight to their dashboard. */
export function GuestOnly({ children }) {
  const { isAuthenticated, initialising } = useAuth();
  if (initialising) return <PageLoader />;
  if (isAuthenticated) return <Navigate to="/app" replace />;
  return children;
}
