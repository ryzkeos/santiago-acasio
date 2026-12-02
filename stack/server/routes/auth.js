import { Router } from 'express';
import bcrypt from 'bcrypt';
import { stacks, change } from '../services/stackStore.js';
import { findAll } from '../services/stackOps.js';

export const authRouter = Router();

const text = (v) => String(v ?? '').trim();
const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const show = ({ password_hash, ...rest }) => rest;

// Start a fresh session for an account. Admins also get adminId, which unlocks /api/admin.
function startSession(req, res, account, status = 200) {
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Something went wrong' });
    req.session.userId = account.id;
    if (account.role === 'admin') req.session.adminId = account.id;
    res.status(status).json(show(account));
  });
}

// Sign in as a reader or an admin. The chosen role has to match the account.
authRouter.post('/login', async (req, res) => {
  const username = text(req.body?.username);
  const role = req.body?.role === 'admin' ? 'admin' : 'user';
  const [account] = findAll(stacks.admins, (a) => a.username === username);
  const ok = account && (await bcrypt.compare(String(req.body?.password ?? ''), account.password_hash));
  if (!ok) return res.status(401).json({ error: 'Wrong username or password' });
  if (account.role !== role) {
    return res.status(403).json({ error: role === 'admin' ? 'This account is not an admin' : 'This is an admin account. Choose Admin to sign in' });
  }
  startSession(req, res, account);
});

// Readers sign themselves up. Admin accounts are only made by other admins.
authRouter.post('/register', async (req, res) => {
  const username = text(req.body?.username);
  const password = String(req.body?.password ?? '');
  if (username.length < 3 || username.length > 50) throw bad('Username must be 3 to 50 characters');
  if (password.length < 6 || password.length > 200) throw bad('Password must be at least 6 characters');
  const password_hash = await bcrypt.hash(password, 10);
  const account = { username, password_hash, role: 'user' };
  change('admins', (stack) => stack.push(account));
  startSession(req, res, account, 201);
});

authRouter.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

authRouter.get('/me', (req, res) => {
  const [me] = findAll(stacks.admins, (a) => a.id === req.session?.userId);
  if (!me) return res.status(401).json({ error: 'Please log in' });
  res.json(show(me));
});
