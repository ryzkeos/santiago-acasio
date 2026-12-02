import { Routes, Route, Navigate } from 'react-router-dom';
import { getUser, homeFor } from './api.js';
import Login from './pages/Login.jsx';
import StaffDashboard from './pages/StaffDashboard.jsx';
import AdminStaff from './pages/AdminStaff.jsx';
import AdminMap from './pages/AdminMap.jsx';
import AdminSetup from './pages/AdminSetup.jsx';

// Role guard:
//   logged out             → /login
//   wrong role for a page  → that role's own home (STAFF on admin → /dashboard, ADMIN on /dashboard → /admin/staff)
function Guard({ role, also, children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role && user.role !== also) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<Guard role="STAFF" also="ADMIN"><StaffDashboard /></Guard>} />
      <Route path="/admin/staff" element={<Guard role="ADMIN"><AdminStaff /></Guard>} />
      <Route path="/admin/map" element={<Guard role="ADMIN"><AdminMap /></Guard>} />
      <Route path="/admin/setup" element={<Guard role="ADMIN"><AdminSetup /></Guard>} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
