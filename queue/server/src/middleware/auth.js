import jwt from 'jsonwebtoken';
import { db } from '../db/connection.js';
import { JWT_SECRET } from '../config.js';
import { HttpError } from './error.js';

const unauthenticated = () => new HttpError(401, 'UNAUTHENTICATED', 'Please log in.');

/** Verifies the bearer token and loads the (still active) user from the DB. */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthenticated());

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return next(unauthenticated());
  }

  // Re-check the DB so deactivated users lose access immediately.
  const user = db
    .prepare('SELECT id, username, full_name, role, avatar FROM users WHERE id = ? AND active = 1')
    .get(payload.sub);
  if (!user) return next(unauthenticated());

  req.user = { id: user.id, username: user.username, fullName: user.full_name, role: user.role, avatar: user.avatar };
  next();
}

/** Must run after requireAuth. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, 'FORBIDDEN', 'You do not have access to this action.'));
    }
    next();
  };
}
