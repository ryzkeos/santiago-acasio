import { useState } from 'react';
import Field from './Field.jsx';
import { LogoMark } from './Header.jsx';
import * as api from '../services/api.js';

const EMPTY_SIGNUP = { name: '', contact: '', businessName: '', username: '', password: '' };

/** Sign-in / create-account page. Calls onAuthed(user) once signed in. */
export default function AuthPage({ onAuthed }) {
  const [tab, setTab] = useState('login');
  const [login, setLogin] = useState({ username: '', password: '' });
  const [signup, setSignup] = useState(EMPTY_SIGNUP);
  const [role, setRole] = useState('user');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function switchTab(next) {
    setTab(next);
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = tab === 'login' ? await api.login(login) : await api.signup(signup);
      if (tab === 'signup') {
        try {
          localStorage.setItem(`role_${user.id}`, JSON.stringify(role));
        } catch {
          // storage unavailable
        }
      }
      onAuthed(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const up = (field) => (v) => setSignup((s) => ({ ...s, [field]: v }));

  return (
    <div className="auth">
      <div className="card card--pad auth-card">
        <div className="brand auth-brand">
          <LogoMark />
          <h1 className="app-title">Comic Book Finder</h1>
        </div>

        <nav className="mode-switch auth-tabs" aria-label="Account">
          <button type="button" className={`mode-btn${tab === 'login' ? ' mode-btn--active' : ''}`} aria-pressed={tab === 'login'} onClick={() => switchTab('login')}>
            Sign In
          </button>
          <button type="button" className={`mode-btn${tab === 'signup' ? ' mode-btn--active' : ''}`} aria-pressed={tab === 'signup'} onClick={() => switchTab('signup')}>
            Create Account
          </button>
        </nav>

        <form className="auth-form" onSubmit={submit} noValidate>
          {tab === 'login' ? (
            <>
              <Field id="login-username" label="Username" autoComplete="username" value={login.username} onChange={(v) => setLogin((l) => ({ ...l, username: v }))} />
              <Field id="login-password" label="Password" type="password" autoComplete="current-password" maxLength={72} value={login.password} onChange={(v) => setLogin((l) => ({ ...l, password: v }))} />
            </>
          ) : (
            <>
              <h2 className="auth-heading">Your Details</h2>
              <Field id="signup-name" label="Name" autoComplete="name" value={signup.name} onChange={up('name')} />
              <div className="field-row">
                <Field id="signup-contact" label="Contact No." maxLength={20} inputMode="tel" autoComplete="tel" value={signup.contact} onChange={up('contact')} />
                <Field id="signup-business" label="Business Name" optional value={signup.businessName} onChange={up('businessName')} />
              </div>
              <nav className="mode-switch" aria-label="Role">
                {['user', 'admin'].map((r) => (
                  <button key={r} type="button" className={`mode-btn${role === r ? ' mode-btn--active' : ''}`} aria-pressed={role === r} onClick={() => setRole(r)}>
                    {r === 'admin' ? 'Admin' : 'User'}
                  </button>
                ))}
              </nav>
              <h2 className="auth-heading">Sign-In</h2>
              <Field id="signup-username" label="Username" autoComplete="username" maxLength={30} value={signup.username} onChange={up('username')} />
              <Field id="signup-password" label="Password (8+ Characters)" type="password" autoComplete="new-password" maxLength={72} value={signup.password} onChange={up('password')} />
            </>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={busy}>
            {tab === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
