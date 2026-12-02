import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { adminApi } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AdminHeader, { AdminSidebar } from './AdminHeader.jsx';

// Guards /admin/*: no session → login page (T-14). Otherwise shows the admin header, sidebar + the page.
export default function AdminRoute() {
  const [me, setMe] = useState(undefined); // undefined = checking, null = not logged in
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout: signOut } = useAuth();

  useEffect(() => {
    adminApi.me().then(setMe, () => setMe(null));
  }, [pathname]);

  if (me === undefined) return null;
  if (me === null) return <Navigate to="/login?role=admin" state={{ from: pathname }} replace />;

  const logout = async () => {
    await signOut();
    navigate('/login?role=admin', { replace: true });
  };

  return (
    <>
      <AdminHeader me={me} onLogout={logout} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
        <AdminSidebar />
        <div className="min-w-0 flex-1 md:overflow-y-auto">
          <div className="mx-auto max-w-5xl px-4 sm:px-10">
            <Outlet context={{ me }} />
          </div>
        </div>
      </div>
    </>
  );
}
