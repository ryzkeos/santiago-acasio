import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

function ResetPassword({ user, onDone }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function save() {
    try {
      await api.patch(`/users/${user.id}`, { password });
      setOpen(false);
      setPassword('');
      setError('');
      onDone();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!open) return <button className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>Reset Password</button>;
  return (
    <span className="row-actions">
      <label className="label" htmlFor={`pw-${user.id}`} style={{ margin: 0 }}>New Password</label>
      <input id={`pw-${user.id}`} className="input input-sm" style={{ width: 130 }} type="password"
        value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn btn-primary btn-sm" onClick={save}>Save</button>
      <button className="btn btn-secondary btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      {error && <span className="error">{error}</span>}
    </span>
  );
}

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ username: '', fullName: '', password: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = () => api.get('/users').then(setUsers).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function add(e) {
    e.preventDefault();
    setError(''); setMessage('');
    try {
      await api.post('/users', form);
      setForm({ username: '', fullName: '', password: '' });
      setMessage('Clerk added.');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggle(u) {
    setError(''); setMessage('');
    try {
      await api.patch(`/users/${u.id}`, { active: !u.active });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Clerks</h1>
          <p className="muted">Create and manage staff accounts.</p>
        </div>
      </div>

      <div className="split">
        <div className="split-main">
          {error && <p className="error" role="alert">{error}</p>}
          {message && <p className="success" role="status">{message}</p>}

          <table className="table">
            <thead>
              <tr><th>Username</th><th>Name</th><th>Role</th><th>Status</th><th className="center">Actions</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.username}</td>
                  <td>{u.fullName}</td>
                  <td style={{ textTransform: 'capitalize' }}>{u.role}</td>
                  <td><span className={`pill ${u.active ? 'pill-success' : 'pill-danger'}`}>{u.active ? 'Active' : 'Inactive'}</span></td>
                  <td className="center">
                    <div className="row-actions center">
                      {u.id !== me.id && (
                        <button className="btn btn-secondary btn-sm" onClick={() => toggle(u)}>
                          {u.active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                      <ResetPassword user={u} onDone={() => setMessage(`Password reset for ${u.username}.`)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form className="card stack" onSubmit={add}>
          <h2>Add Clerk</h2>
          <div className="stack">
            <div>
              <label className="label" htmlFor="u-username">Username</label>
              <input id="u-username" className="input" value={form.username} onChange={set('username')} required />
            </div>
            <div>
              <label className="label" htmlFor="u-fullName">Full Name</label>
              <input id="u-fullName" className="input" value={form.fullName} onChange={set('fullName')} required />
            </div>
            <div>
              <label className="label" htmlFor="u-password">Password (Min 6)</label>
              <input id="u-password" className="input" type="password" value={form.password} onChange={set('password')} required minLength={6} />
            </div>
          </div>
          <div><button className="btn btn-primary btn-block">Add Clerk</button></div>
        </form>
      </div>
    </>
  );
}
