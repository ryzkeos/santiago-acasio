import { NavLink, useNavigate } from 'react-router-dom';
import { ParkingIcon, WindowGrid } from './icons.jsx';

// Shared header banner. Props: { user: { fullName, role }, tabs?: boolean, children? }
// children = optional content in the middle of the banner (the dashboard puts its status message there).
// tabs = the admin "Staff accounts | Floor map" links.
export default function Header({ user, tabs = false, children }) {
  const navigate = useNavigate();

  function logout() {
    localStorage.clear();
    navigate('/login', { replace: true });
  }

  // Active tab: white pill; the other: plain white text on the banner.
  const tabClass = ({ isActive }) =>
    `rounded-lg px-4 py-2 text-sm font-semibold ${isActive ? 'bg-surface text-accent' : 'text-white hover:bg-white/10'}`;

  return (
    <header className="relative overflow-hidden bg-linear-to-r from-brand-dark to-brand text-white">
      {/* Decorative window grid, fading out to the left */}
      <WindowGrid className="pointer-events-none absolute inset-y-0 right-0 h-full w-1/2 opacity-15 [mask-image:linear-gradient(to_left,black,transparent)]" />

      <div className="relative flex min-h-20 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-3 short:min-h-[4.5rem] short:py-2">
        <div className="flex items-center gap-5">
          <ParkingIcon className="size-10" />
          <div className="h-10 w-px bg-white/30" />
          <div>
            <h1 className="text-xl font-bold leading-tight tracking-tight">Robinsons Parking Slot Grabber System</h1>
            <p className="text-sm text-white/90">Smart Parking Slot Assignment</p>
          </div>
        </div>

        <div className={`order-last flex min-w-0 basis-full justify-center ${tabs ? 'xl:order-none xl:flex-1 xl:basis-0' : 'lg:order-none lg:flex-1 lg:basis-0'}`}>{children}</div>

        <div className="flex items-center gap-4">
          {tabs && (
            <nav className="flex gap-1">
              <NavLink to="/dashboard" className={tabClass}>Dashboard</NavLink>
              <NavLink to="/admin/staff" className={tabClass}>Staff Accounts</NavLink>
              <NavLink to="/admin/map" className={tabClass}>Floor Map</NavLink>
              <NavLink to="/admin/setup" className={tabClass}>Pricing &amp; Slots</NavLink>
            </nav>
          )}
          <span className="text-sm text-white/90">{user?.fullName}</span>
          <button
            type="button"
            onClick={logout}
            className="h-10 rounded-lg border border-white/60 px-4 text-sm font-semibold text-white hover:bg-white/10"
          >
            Log Out
          </button>
        </div>
      </div>
    </header>
  );
}
