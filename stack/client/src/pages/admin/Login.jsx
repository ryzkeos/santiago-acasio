import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminApi } from '../../api/client.js';
import AdminHeader from '../../components/AdminHeader.jsx';

export const input = 'h-11 w-full rounded-[10px] border border-border bg-bg px-3 text-[15px] outline-none focus:border-accent';

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminApi.login(username, password);
      navigate('/admin/comics', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <AdminHeader />
      <main className="min-h-0 w-full flex-1 overflow-y-auto bg-surface">
        <div className="mx-auto mt-16 mb-16 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border bg-bg p-8 shadow-lg">
        <h1 className="text-[28px] font-extrabold tracking-[-1px]">Admin login</h1>
        <p className="mt-1 text-sm text-muted">Sign in to manage the catalog.</p>
        <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
          <label className="text-sm font-bold">
            Username
            <input className={`${input} mt-1`} value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
          </label>
          <label className="text-sm font-bold">
            Password
            <input className={`${input} mt-1`} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={busy} className="mt-2 h-11 rounded-[10px] bg-accent text-sm font-bold text-bg disabled:opacity-40">
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        </div>
      </main>
    </>
  );
}
