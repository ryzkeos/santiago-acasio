const MODES = [
  { id: 'buyer', label: 'Find A Shop' },
  { id: 'seller', label: 'Add Shop', admin: true },
];

export function LogoMark() {
  return (
    <svg className="logo-mark" width="30" height="30" viewBox="0 0 72 72" aria-hidden="true">
      <rect width="72" height="72" rx="16" fill="#18181B" />
      <line x1="18" y1="50" x2="34" y2="36" stroke="#76766F" strokeWidth="4" />
      <line x1="34" y1="36" x2="54" y2="22" stroke="#D92D20" strokeWidth="6" strokeLinecap="round" />
      <circle cx="18" cy="50" r="8" fill="#3B82F6" />
      <circle cx="34" cy="36" r="7" fill="#FFFFFF" />
      <circle cx="54" cy="22" r="8" fill="#FFFFFF" />
    </svg>
  );
}

export default function Header({ mode, onModeChange, user, onSignOut }) {
  return (
    <header className="app-header">
      <div className="brand">
        <LogoMark />
        <h1 className="app-title">Comic Book Finder</h1>
      </div>
      <nav className="mode-switch" aria-label="Mode">
        {MODES.filter((m) => !m.admin || user.role === 'admin').map((m) => (
          <button
            key={m.id}
            type="button"
            className={`mode-btn${mode === m.id ? ' mode-btn--active' : ''}`}
            aria-pressed={mode === m.id}
            onClick={() => onModeChange(m.id)}
          >
            {m.label}
          </button>
        ))}
      </nav>
      <span className="app-badge">{user.role === 'admin' ? 'Admin' : 'User'}</span>
      <div className="account">
        <span className="account-name">{user.name}</span>
        <button type="button" className="btn btn--secondary btn--inline" onClick={onSignOut}>Sign Out</button>
      </div>
    </header>
  );
}
