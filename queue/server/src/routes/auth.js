import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/connection.js';
import { JWT_SECRET } from '../config.js';
import { HttpError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { str } from './validate.js';

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Username and password are required.');
  }

  const row = db.prepare('SELECT * FROM users WHERE username = ? AND active = 1').get(username);
  // One message for unknown user, wrong password and inactive user.
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
  }

  const token = jwt.sign({ sub: row.id, role: row.role, username: row.username }, JWT_SECRET, {
    expiresIn: '8h',
  });
  res.json({
    token,
    user: { id: row.id, username: row.username, fullName: row.full_name, role: row.role, avatar: row.avatar },
  });
});

authRouter.patch('/me', requireAuth, (req, res) => {
  const b = req.body || {};
  const fullName = str('fullName', b.fullName);
  const username = str('username', b.username);
  if (db.prepare('SELECT 1 FROM users WHERE username = ? AND id <> ?').get(username, req.user.id)) {
    throw new HttpError(409, 'USERNAME_TAKEN', 'That username is already taken.');
  }

  let hash = null;
  if (b.newPassword) {
    if (typeof b.newPassword !== 'string' || b.newPassword.length < 6) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'New password must be at least 6 characters.');
    }
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (typeof b.currentPassword !== 'string' || !bcrypt.compareSync(b.currentPassword, row.password_hash)) {
      throw new HttpError(400, 'WRONG_PASSWORD', 'Current password is incorrect.');
    }
    hash = bcrypt.hashSync(b.newPassword, 10);
  }

  db.prepare('UPDATE users SET full_name = ?, username = ?, password_hash = COALESCE(?, password_hash) WHERE id = ?')
    .run(fullName, username, hash, req.user.id);
  res.json({ user: { ...req.user, fullName, username } });
});

const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

authRouter.patch('/me/avatar', requireAuth, (req, res) => {
  const { avatar } = req.body || {};
  if (avatar !== null && (typeof avatar !== 'string' || avatar.length > 90000 || !IMAGE.test(avatar))) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Photo must be a small PNG, JPG or WEBP image.');
  }
  db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(avatar, req.user.id);
  res.json({ user: { ...req.user, avatar } });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
