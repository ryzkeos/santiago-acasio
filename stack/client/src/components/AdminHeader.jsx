import { Link, NavLink } from 'react-router-dom';
import Logo, { brandCell } from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const LINKS = [['comics', 'Comics'], ['genres', 'Genres'], ['categories', 'Categories'], ['admins', 'Admins']];
const plain = 'flex h-11 shrink-0 items-center rounded-[10px] px-3 text-sm font-bold hover:bg-surface';

// Admin sidebar: the four managed stacks. Same 250px column as the catalog's genre sidebar,
// so its divider lines up with the brand cell's border. On phones it becomes a row of tabs.
export function AdminSidebar() {
  return (
    <aside className="border-border px-4 pt-4 sm:px-10 md:w-[250px] md:shrink-0 md:overflow-y-auto md:border-r md:py-8 md:pr-6">
      <div className="mb-1.5 hidden text-xs font-bold tracking-[1px] text-muted md:block">MANAGE</div>
      <nav className="flex gap-1 overflow-x-auto md:flex-col">
        {LINKS.map(([kind, label]) => (
          <NavLink
            key={kind}
            to={`/admin/${kind}`}
            className={({ isActive }) =>
              `flex min-h-9 shrink-0 items-center rounded-lg px-2.5 text-sm font-semibold ${isActive ? 'bg-accent-soft text-accent' : 'hover:bg-surface'}`}
          >
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

// Header for /admin pages. Without `me` (login page) it shows only the brand, theme and a link to the site.
export default function AdminHeader({ me, onLogout }) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-[18px] sm:flex-nowrap sm:gap-4 sm:px-10">
      <Link to={me ? '/admin/comics' : '/admin/login'} className={brandCell}>
        <Logo />
      </Link>

      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <Link to="/" className={plain}>View site</Link>
        {me && (
          <button type="button" onClick={onLogout} className="flex h-11 shrink-0 items-center rounded-[10px] bg-text px-4 text-sm font-bold text-bg">
            Log out
          </button>
        )}
      </div>
    </header>
  );
}
