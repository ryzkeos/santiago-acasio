import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Logo from '../../components/Logo.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { input } from '../../components/inputStyles.js';
import { useAuth } from '../../context/AuthContext.jsx';

const ROLES = [
  ['user', 'Reader', 'Browse, build your reading pile'],
  ['admin', 'Admin', 'Edit contents and import comics'],
];

// A small tilted pile of cards: the stack idea, drawn with plain boxes.
function StackArt() {
  const cards = [
    ['#3 · Watchmen', 'rotate-[-7deg] translate-y-10 opacity-60'],
    ['#2 · Akira', 'rotate-[4deg] translate-y-5 opacity-80'],
    ['#1 TOP · Saga', 'rotate-[-2deg]'],
  ];
  return (
    <div aria-hidden="true" className="relative mx-auto mt-10 h-56 w-72">
      {cards.map(([label, tilt]) => (
        <div key={label} className={`absolute inset-x-4 top-0 flex h-36 items-end rounded-2xl bg-bg p-4 text-sm font-extrabold text-text shadow-2xl ${tilt}`}>
          {label}
        </div>
      ))}
    </div>
  );
}

function EyeIcon({ off }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') === 'admin' ? 'admin' : 'user');
  const [mode, setMode] = useState('login'); // login | register (readers only)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const registering = role === 'user' && mode === 'register';

  const pickRole = (next) => {
    setRole(next);
    if (next === 'admin') setMode('login');
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (registering) await register(username, password);
      else await login(username, password, role);
      const from = location.state?.from;
      navigate(role === 'admin' ? (from?.startsWith('/admin') ? from : '/admin/comics') : (from && !from.startsWith('/admin') ? from : '/'), { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const tab = (active) => `flex-1 rounded-[8px] px-3 py-2 text-sm font-bold transition-colors ${active ? 'bg-bg text-text shadow-sm' : 'text-muted hover:text-text'}`;

  return (
    <main className="grid min-h-dvh bg-bg lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-accent p-12 text-bg lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-bg/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-bg/10" />
        <p className="relative text-sm font-extrabold tracking-[2px]">COMICSTACKS</p>
        <div className="relative">
          <h2 className="max-w-md text-[44px] leading-[1.05] font-extrabold tracking-[-1.5px]">Your Comics, Stacked In Order.</h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed opacity-90">
            Sign in to keep a reading pile and finish what is on top. Admins edit the catalog and import new comics.
          </p>
          <StackArt />
        </div>
        <p className="relative text-xs font-bold opacity-80">Last In, First Out</p>
      </section>

      <section className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="Back to the catalog"><Logo /></Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-[32px] leading-tight font-extrabold tracking-[-1px]">{registering ? 'Create Your Account' : 'Welcome Back'}</h1>
          <p className="mt-1 text-sm text-muted">
            {registering ? 'Free for readers. Takes a few seconds.' : 'Choose how you want to sign in.'}
          </p>

          <div role="radiogroup" aria-label="Sign in as" className="mt-6 grid grid-cols-2 gap-2">
            {ROLES.map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={role === value}
                onClick={() => pickRole(value)}
                className={`rounded-[12px] border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  role === value ? 'border-accent bg-accent-soft' : 'border-border bg-raised hover:bg-surface'
                }`}
              >
                <span className={`block text-sm font-extrabold ${role === value ? 'text-accent' : ''}`}>{label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">{hint}</span>
              </button>
            ))}
          </div>

          {role === 'user' && (
            <div className="mt-4 flex gap-1 rounded-[10px] bg-surface p-1" role="tablist" aria-label="Account action">
              <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => { setMode('login'); setError(''); }} className={tab(mode === 'login')}>Sign In</button>
              <button type="button" role="tab" aria-selected={mode === 'register'} onClick={() => { setMode('register'); setError(''); }} className={tab(mode === 'register')}>Create Account</button>
            </div>
          )}

          <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
            <label className="text-sm font-bold">
              Username
              <input className={`${input} mt-1`} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required autoFocus />
            </label>
            <label className="text-sm font-bold">
              Password
              <span className="relative mt-1 block">
                <input
                  className={`${input} pr-11`}
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  minLength={registering ? 6 : undefined}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center text-muted hover:text-text"
                >
                  <EyeIcon off={show} />
                </button>
              </span>
              {registering && <span className="mt-1 block text-xs font-normal text-muted">At least 6 characters.</span>}
            </label>
            {error && <p role="alert" className="rounded-[8px] bg-surface px-3 py-2 text-sm text-danger">{error}</p>}
            <button type="submit" disabled={busy} className="mt-2 h-12 rounded-[10px] bg-accent text-sm font-extrabold text-bg transition-opacity hover:opacity-90 disabled:opacity-40">
              {busy ? 'Please Wait…' : registering ? 'Create Account' : role === 'admin' ? 'Sign In As Admin' : 'Sign In'}
            </button>
          </form>

          <Link to="/" className="mt-6 text-center text-sm font-bold text-muted hover:text-accent">Continue As Guest →</Link>
        </div>
      </section>
    </main>
  );
}
