import { stacks } from '../services/stackStore.js';
import { findAll } from '../services/stackOps.js';

// Admin routes need a session whose admin still exists in the admins stack.
export function requireAdmin(req, res, next) {
  const id = req.session?.adminId;
  if (id && findAll(stacks.admins, (a) => a.id === id).length) return next();
  res.status(401).json({ error: 'Please log in' });
}
