import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import Avatar from '../components/Avatar.jsx';

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({
    fullName: user.fullName, username: user.username, currentPassword: '', newPassword: '',
  });
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await updateProfile(form);
      setForm((f) => ({ ...f, currentPassword: '', newPassword: '' }));
      setMessage({ kind: 'success', text: 'Profile saved.' });
    } catch (err) {
      setMessage({ kind: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const field = (id, label, extra = {}) => (
    <div>
      <label className="label" htmlFor={`me-${id}`}>{label}</label>
      <input id={`me-${id}`} className="input" value={form[id]}
        onChange={(e) => setForm({ ...form, [id]: e.target.value })} {...extra} />
    </div>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Profile</h1>
          <p className="muted">Update your account details.</p>
        </div>
      </div>

      <div className="card profile-head">
        <Avatar name={user.fullName} large />
        <div>
          <h2>{user.fullName}</h2>
          <span className="pill pill-accent">{user.role === 'admin' ? 'Admin' : 'Clerk'}</span>
        </div>
      </div>

      <form className="card stack" onSubmit={submit}>
        <h2>Account Details</h2>
        <div className="form-grid">
          {field('fullName', 'Full Name', { required: true })}
          {field('username', 'Email or Username', { required: true, autoComplete: 'username' })}
        </div>
        <h2>Change Password</h2>
        <div className="form-grid">
          {field('currentPassword', 'Current Password', { type: 'password', autoComplete: 'current-password', required: !!form.newPassword })}
          {field('newPassword', 'New Password', { type: 'password', autoComplete: 'new-password', minLength: 6 })}
        </div>
        {message && <p className={message.kind} role="status">{message.text}</p>}
        <div><button className="btn btn-primary" disabled={busy}>Save Changes</button></div>
      </form>
    </>
  );
}
