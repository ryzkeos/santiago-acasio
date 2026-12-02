import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, homeFor } from '../api.js';
import { ParkingIcon } from '../components/icons.jsx';
import GarageIllustration from '../components/GarageIllustration.jsx';

const fieldClass =
  'h-10 w-full rounded-full bg-login-field px-4 text-sm text-white placeholder:text-white/60 focus:outline-2 focus:outline-mint';

// Spec: specs/M4-authentication.md · Layout: SPEC.md → UI screens → 1. Login
export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault(); // a form submits on Enter
    setError('');
    setBusy(true);
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: { username: username.trim(), password } });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      navigate(homeFor(user.role), { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-login-bg p-6 font-sans text-white">
      {/* Backdrop shapes */}
      <div className="absolute -bottom-64 -left-44 size-[620px] rounded-full bg-login-shape" />
      <div className="absolute -right-40 -top-56 size-[560px] rounded-full bg-login-shape" />
      <div className="absolute left-28 top-14 size-20 rounded-full bg-white/10" />
      <div className="absolute left-8 top-36 size-7 rounded-full bg-white/10" />
      <div className="absolute bottom-16 right-20 size-28 rounded-full bg-white/10" />
      <div className="absolute bottom-8 right-64 size-9 rounded-full bg-white/10" />

      {/* Card */}
      <div className="relative w-full max-w-[660px] overflow-hidden rounded-[32px] bg-login-panel shadow-2xl lg:h-[min(440px,calc(100vh-3rem))] lg:min-h-[400px]">
        {/* White shape */}
        <svg viewBox="0 0 1180 640" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 hidden size-full lg:block">
          <path d="M0 0H415C349 105 469 210 518 320C567 430 513 540 436 640H0Z" fill="#FFFFFF" />
        </svg>

        {/* Left: logo at the top, illustration in the middle, tagline at the bottom */}
        <div className="absolute inset-y-0 left-0 hidden w-[44%] flex-col px-7 pb-5 pt-6 lg:flex">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-white">
              <ParkingIcon className="size-5" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold text-brand-dark">Robinsons Parking</p>
              <p className="text-[11px] text-ink-3">Slot Grabber System</p>
            </div>
          </div>
          <div className="flex flex-1 items-center justify-center">
            <GarageIllustration className="h-auto w-full max-w-[210px]" />
          </div>
          <p className="text-[11px] text-ink-3">Smart parking slot assignment</p>
        </div>

        {/* Right: form in the middle, helper note at the bottom (same baseline as the tagline) */}
        <div className="flex flex-col gap-4 p-8 sm:p-10 lg:absolute lg:inset-y-0 lg:right-0 lg:w-[56%] lg:gap-0 lg:p-0 lg:px-8 lg:pb-5">
          <div className="flex items-center gap-3.5 lg:hidden">
            <ParkingIcon className="size-11" />
            <p className="text-lg font-bold leading-tight">Robinsons Parking<br />Slot Grabber System</p>
          </div>

          <div className="flex w-full flex-col justify-center gap-4 lg:mx-auto lg:max-w-[300px] lg:flex-1">
            <div className="lg:text-center">
              <h1 className="text-3xl font-bold leading-none tracking-tight">Login</h1>
              <p className="mt-2 text-[13px] text-white/75">Use your staff or admin account.</p>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-[13px] font-medium">
                Username
                <input
                  className={fieldClass}
                  placeholder="Enter your username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-[13px] font-medium">
                Password
                <input
                  className={fieldClass}
                  type="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="mt-1 h-10 rounded-full bg-mint text-sm font-bold text-brand-dark hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint disabled:opacity-60"
              >
                Log in
              </button>
              {/* Reserved height, so the form does not move when an error appears */}
              <div className="min-h-9">
                {error && <p role="alert" className="rounded-lg bg-surface px-3 py-2 text-[13px] text-danger">{error}</p>}
              </div>
            </form>
          </div>

          <p className="text-[11px] leading-relaxed text-white/75 lg:text-center">No account? Ask your administrator.</p>
        </div>
      </div>
    </div>
  );
}
