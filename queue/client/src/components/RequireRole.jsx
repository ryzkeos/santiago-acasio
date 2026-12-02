import { Navigate } from 'react-router-dom';
import { useAuth, homeFor } from '../auth.jsx';

/** No roles given = any logged-in user. Wrong role goes to that user's home page. */
export default function RequireRole({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}
