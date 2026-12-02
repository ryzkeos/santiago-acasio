import { createHash, randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from '../db/seed.js';
import { AppError } from '../errors.js';

const SESSION_MS = 8 * 60 * 60 * 1000;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function validateRequired(username, password) {
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password.trim()) {
    throw new AppError('CREDENTIALS_REQUIRED');
  }
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export class AuthService {
  constructor(db) {
    this.findUser = db.prepare('SELECT id, username, password_hash, role, display_name AS name FROM users WHERE username = ?');
    this.insertUser = db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)');
    this.insertSession = db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
    this.findSession = db.prepare(`
      SELECT users.id, users.username, users.role, users.display_name AS name, sessions.expires_at
      FROM sessions JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = ?
    `);
    this.deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
    this.createAccount = db.transaction((username, password) => {
      if (this.findUser.get(username)) throw new AppError('USERNAME_TAKEN');
      const { lastInsertRowid } = this.insertUser.run(username, hashPassword(password), Date.now());
      return { token: this.#startSession(lastInsertRowid), username, name: username, role: 'user' };
    });
  }

  signup(username, password) {
    validateRequired(username, password);
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) throw new AppError('INVALID_USERNAME');
    if (password.length < 8 || password.length > 72) throw new AppError('WEAK_PASSWORD');
    return this.createAccount.immediate(username.toLowerCase(), password);
  }

  login(username, password) {
    validateRequired(username, password);
    const user = this.findUser.get(username.toLowerCase());
    if (!user || !verifyPassword(password, user.password_hash)) throw new AppError('INVALID_CREDENTIALS');
    return { token: this.#startSession(user.id), username: user.username, name: user.name ?? user.username, role: user.role };
  }

  #startSession(userId) {
    const token = randomBytes(32).toString('hex');
    this.insertSession.run(tokenHash(token), userId, Date.now() + SESSION_MS);
    return token;
  }

  verify(token) {
    if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;
    const hash = tokenHash(token);
    const session = this.findSession.get(hash);
    if (!session) return null;
    if (session.expires_at <= Date.now()) {
      this.deleteSession.run(hash);
      return null;
    }
    return { id: session.id, username: session.username, name: session.name ?? session.username, role: session.role };
  }

  logout(token) {
    if (typeof token === 'string' && TOKEN_PATTERN.test(token)) this.deleteSession.run(tokenHash(token));
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') throw new AppError('FORBIDDEN');
  next();
}

export function requireAuth(authService) {
  return (req, res, next) => {
    const token = /^Bearer +([^\s]+)$/i.exec(req.get('Authorization') ?? '')?.[1];
    const user = authService.verify(token);
    if (!user) throw new AppError('UNAUTHORIZED');
    req.user = user;
    req.authToken = token;
    next();
  };
}
