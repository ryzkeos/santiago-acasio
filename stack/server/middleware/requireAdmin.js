import { stacks } from '../services/stackStore.js';
import { findAll } from '../services/stackOps.js';

// Admin routes need a session whose account still exists in the accounts stack with the admin role.
export function requireAdmin(req, res, next) {
  const id = req.session?.adminId;
  if (id && findAll(stacks.admins, (a) => a.id === id && a.role === 'admin').length) return next();
  res.status(401).json({ error: 'Please log in' });
}
