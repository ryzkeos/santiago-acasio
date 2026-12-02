import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db/connection.js';
import { HttpError } from '../middleware/error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { str } from './validate.js';

export const usersRouter = Router();
usersRouter.use(requireAuth, requireRole('admin'));

const SELECT = 'SELECT id, username, full_name AS fullName, role, active FROM users';
const present = (u) => ({ ...u, active: !!u.active });

function password(v) {
  if (typeof v !== 'string' || v.length < 6) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'password must be at least 6 characters.');
  }
  return bcrypt.hashSync(v, 10);
}

usersRouter.get('/', (req, res) => {
  res.json(db.prepare(`${SELECT} ORDER BY id`).all().map(present));
});

usersRouter.post('/', (req, res) => {
  const b = req.body || {};
  const username = str('username', b.username);
  const fullName = str('fullName', b.fullName);
  const hash = password(b.password);
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) {
    throw new HttpError(409, 'USERNAME_TAKEN', 'That username is already taken.');
  }
  // Role is forced: admin accounts are never created through the API.
  const { lastInsertRowid } = db
    .prepare("INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, 'clerk')")
    .run(username, hash, fullName);
  res.status(201).json(present(db.prepare(`${SELECT} WHERE id = ?`).get(lastInsertRowid)));
});

usersRouter.patch('/:id', (req, res) => {
  const user = db.prepare(`${SELECT} WHERE id = ?`).get(req.params.id);
  if (!user) throw new HttpError(404, 'NOT_FOUND', 'User not found.');
  const b = req.body || {};

  if (b.active !== undefined && typeof b.active !== 'boolean') {
    throw new HttpError(400, 'VALIDATION_ERROR', 'active must be true or false.');
  }
  if (b.active === false && user.id === req.user.id) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'You cannot deactivate your own account.');
  }
  const fullName = b.fullName !== undefined ? str('fullName', b.fullName) : user.fullName;
  const active = b.active !== undefined ? (b.active ? 1 : 0) : user.active;
  db.prepare('UPDATE users SET full_name = ?, active = ? WHERE id = ?').run(fullName, active, user.id);
  if (b.password !== undefined) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(password(b.password), user.id);
  }
  res.json(present(db.prepare(`${SELECT} WHERE id = ?`).get(user.id)));
});
