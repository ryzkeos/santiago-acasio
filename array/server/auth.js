// Login, JWT, and route guards.
// Spec: specs/M4-authentication.md
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { findUserByUsername, findUserById } = require('./db');
const { err } = require('./parkingLot');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

// Wrong user or password → 401; deactivated → 403; else a signed 8h token.
// The token holds only { id, role }; the name and active flag are read from the DB on every request.
function login(username, password) {
  const user = findUserByUsername(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    throw err('Invalid username or password.', 401);
  if (user.is_active === 0) throw err('This account is deactivated.', 403);

  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '8h' });
  return { token, user: { id: user.id, fullName: user.full_name, role: user.role } };
}

// Checks the token AND that the account still exists and is active, on every request.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return next(err('Session expired. Please log in again.', 401));
  }

  const user = findUserById(payload.id);
  if (!user || user.is_active === 0) return next(err('This account is deactivated.', 403));

  req.user = { id: user.id, role: user.role, fullName: user.full_name };
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) return next(err('You do not have access to this page.', 403));
    next();
  };
}

module.exports = { JWT_SECRET, login, requireAuth, requireRole };
