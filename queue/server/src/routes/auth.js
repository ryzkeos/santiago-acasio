import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/connection.js';
import { JWT_SECRET } from '../config.js';
import { HttpError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';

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
    user: { id: row.id, username: row.username, fullName: row.full_name, role: row.role },
  });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
