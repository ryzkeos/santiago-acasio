import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Logo from './Logo.jsx';

const icon = (d) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICONS = {
  products: icon('M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8'),
  users: icon('M17 21v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M10 11a4 4 0 100-8 4 4 0 000 8zM21 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75'),
  sales: icon('M3 3v18h18M7 15l4-4 3 3 5-6'),
  queues: icon('M4 6h16M4 12h16M4 18h10'),
  order: icon('M12 5v14M5 12h14'),
};

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

const NAV = {
  admin: [
    { to: '/products', label: 'Products', icon: ICONS.products },
    { to: '/users', label: 'Clerks', icon: ICONS.users },
    { to: '/sales', label: 'Sales', icon: ICONS.sales },
    { to: '/queues', label: 'Queues', icon: ICONS.queues },
  ],
  clerk: [
    { to: '/orders/new', label: 'New Order', icon: ICONS.order },
    { to: '/queues', label: 'Queues', icon: ICONS.queues },
    { to: '/products', label: 'Products', icon: ICONS.products },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="app">
      <aside className="sidebar halftone">
        <Logo />
        <nav className="nav" aria-label="Main">
          {NAV[user.role].map((item) => (
            <NavLink key={item.to} to={item.to}>
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">{initials(user.fullName)}</span>
            <div>
              <div>{user.fullName}</div>
              <div className="role">{user.role}</div>
            </div>
          </div>
          <button className="btn btn-secondary" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
