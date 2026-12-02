import { useCallback, useEffect, useState } from 'react';
import { api, getUser } from '../api.js';
import Header from '../components/Header.jsx';
import { Card, CardTitle, Field, Button, StatusPill, inputClass } from '../components/ui.jsx';
import { UsersIcon } from '../components/icons.jsx';

const EMPTY_ADD = { username: '', fullName: '', password: '' };
const actionClass = 'h-8 rounded-md px-2.5 text-[13px] font-medium text-ink-2 hover:bg-tint hover:text-accent';

// Admin: staff accounts. Spec: specs/M7-admin-pages.md
export default function AdminStaff() {
  const user = getUser();
  const [staff, setStaff] = useState([]);
  const [add, setAdd] = useState(EMPTY_ADD);
  const [editing, setEditing] = useState(null); // { staff, focus: 'fullName' | 'password' } or null
  const [edit, setEdit] = useState({ fullName: '', password: '' });
  const [status, setStatus] = useState({ message: '', kind: 'success' });

  const say = (message, kind = 'success') => setStatus({ message, kind });

  const load = useCallback(async () => {
    try {
      setStaff(await api('/admin/staff'));
    } catch (e) {
      say(e.message, 'error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addStaff(e) {
    e.preventDefault();
    try {
      const created = await api('/admin/staff', { method: 'POST', body: add });
      setAdd(EMPTY_ADD);
      say(`Staff ${created.username} added.`);
      load();
    } catch (err) {
      say(err.message, 'error');
    }
  }

  // Edit and Reset password share one form; only the focused field differs.
  function startEdit(s, focus) {
    setEditing({ staff: s, focus });
    setEdit({ fullName: s.fullName, password: '' });
  }

  async function save(e) {
    e.preventDefault();
    const body = { fullName: edit.fullName };
    if (edit.password !== '') body.password = edit.password; // blank = keep the current password
    try {
      const updated = await api(`/admin/staff/${editing.staff.id}`, { method: 'PUT', body });
      setEditing(null);
      say(edit.password !== '' ? `Password reset for ${updated.username}.` : `Staff ${updated.username} updated.`);
      load();
    } catch (err) {
      say(err.message, 'error');
    }
  }

  async function setActive(s, isActive) {
    try {
      await api(`/admin/staff/${s.id}`, { method: 'PUT', body: { isActive } });
      say(`${s.username} ${isActive ? 'activated' : 'deactivated'}.`);
      load();
    } catch (err) {
      say(err.message, 'error');
    }
  }

  async function remove(s) {
    try {
      const result = await api(`/admin/staff/${s.id}`, { method: 'DELETE' }); // null on 204 (deleted)
      if (editing?.staff.id === s.id) setEditing(null);
      say(result?.deactivated ? 'Staff has ticket history, so the account was deactivated instead.' : `Staff ${s.username} deleted.`);
      load();
    } catch (err) {
      say(err.message, 'error');
    }
  }

  return (
    <div className="min-h-screen bg-bg font-sans text-ink">
      <Header user={user} tabs>
        <StatusPill message={status.message} kind={status.kind} />
      </Header>
      <main className="grid grid-cols-12 content-start gap-6 px-6 py-6 short:gap-4 short:py-4">
        <div className="col-span-12 flex flex-col gap-6 short:gap-4">
          {editing ? (
            <Card>
              <CardTitle title={`Edit ${editing.staff.username}`} subtitle="Change the name, or set a new password." icon={<UsersIcon className="size-6" />} />
              {/* key remounts the form so autoFocus lands on the right field for Edit vs Reset password */}
              <form key={`${editing.staff.id}-${editing.focus}`} noValidate className="grid items-end gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_auto]" onSubmit={save}>
                <Field label="Full Name">
                  <input
                    className={inputClass}
                    autoFocus={editing.focus === 'fullName'}
                    value={edit.fullName}
                    onChange={(e) => setEdit({ ...edit, fullName: e.target.value })}
                  />
                </Field>
                <Field label="New password" hint="Leave blank to keep">
                  <input
                    className={inputClass}
                    type="password"
                    autoComplete="new-password"
                    autoFocus={editing.focus === 'password'}
                    value={edit.password}
                    onChange={(e) => setEdit({ ...edit, password: e.target.value })}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3 md:col-span-2 xl:col-span-1 xl:w-80">
                  <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
                  <Button type="submit">Save</Button>
                </div>
              </form>
            </Card>
          ) : (
            <Card>
              <CardTitle title="Add staff" subtitle="Create a login for a new staff member." icon={<UsersIcon className="size-6" />} />
              <form noValidate className="grid items-end gap-4 md:grid-cols-3 xl:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={addStaff}>
                <Field label="Username">
                  <input className={inputClass} autoComplete="off" value={add.username} onChange={(e) => setAdd({ ...add, username: e.target.value })} />
                </Field>
                <Field label="Full Name">
                  <input className={inputClass} autoComplete="off" value={add.fullName} onChange={(e) => setAdd({ ...add, fullName: e.target.value })} />
                </Field>
                <Field label="Password" hint="At least 6 characters">
                  <input
                    className={inputClass}
                    type="password"
                    autoComplete="new-password"
                    value={add.password}
                    onChange={(e) => setAdd({ ...add, password: e.target.value })}
                  />
                </Field>
                <Button type="submit" className="w-full md:col-span-3 xl:col-span-1 xl:w-44">Add staff</Button>
              </form>
            </Card>
          )}

          <Card>
            <CardTitle title="Staff accounts" subtitle="Edit, reset, deactivate, or delete staff." icon={<UsersIcon className="size-6" />} meta={`${staff.length} staff`} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-3">
                    <th className="w-[18%] pb-3 font-semibold">Username</th>
                    <th className="w-[26%] pb-3 font-semibold">Full Name</th>
                    <th className="w-[12%] pb-3 font-semibold">Status</th>
                    <th className="w-[14%] pb-3 font-semibold">Created</th>
                    <th className="pb-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-ink-3">No staff accounts yet. Add one above.</td>
                    </tr>
                  )}
                  {staff.map((s) => (
                    <tr key={s.id} className={`h-[52px] border-t border-divider first:border-t-0 ${editing?.staff.id === s.id ? 'bg-tint' : 'hover:bg-bg'}`}>
                      <td className="font-semibold">{s.username}</td>
                      <td>{s.fullName}</td>
                      <td>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s.isActive ? 'bg-success-dot/10 text-success' : 'bg-divider text-ink-2'}`}
                        >
                          {s.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="text-ink-2">{new Date(s.createdAt).toLocaleDateString()}</td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-1">
                          <button type="button" className={actionClass} onClick={() => startEdit(s, 'fullName')}>Edit</button>
                          <button type="button" className={actionClass} onClick={() => startEdit(s, 'password')}>Reset password</button>
                          <button type="button" className={actionClass} onClick={() => setActive(s, !s.isActive)}>
                            {s.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button type="button" className="h-8 rounded-md px-2.5 text-[13px] font-medium text-danger hover:bg-danger-dot/10" onClick={() => remove(s)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
