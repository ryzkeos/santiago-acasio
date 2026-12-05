import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../auth.jsx';
import Logo from '../components/Logo.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(username, password);
      navigate(homeFor(u.role), { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <section className="login-hero halftone">
        <Logo tagline="Staff Sales Desk" />
        <div className="stack">
          <h2 className="login-hero-title">Every order, <span>first come, first served.</span></h2>
          <p>Ring up orders, move them through processing and pickup in arrival order, and keep stock and sales in step.</p>
        </div>
      </section>
      <div className="login-side">
      <form className="card login-card stack" onSubmit={submit}>
        <h1>Sign In</h1>
        <p className="muted">Use your staff email or username and password.</p>
        <div>
          <label className="label" htmlFor="username">Email or Username</label>
          <input id="username" className="input" value={username} autoComplete="username"
            onChange={(e) => setUsername(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" className="input" type="password" value={password} autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing In…' : 'Sign In'}</button>
      </form>
      </div>
    </div>
  );
}
