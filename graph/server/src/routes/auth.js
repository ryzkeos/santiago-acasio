import express from 'express';
import { MAX_TEXT } from '../config.js';
import { HttpError } from './api.js';
import { findSellerByOwner } from '../db/repo.js';
import {
  hashPassword, verifyPassword, createSession, getUserBySession, endSession,
  readCookie, sessionCookie, clearedCookie,
} from '../services/auth.js';
import { validContact } from '../services/validation.js';

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const validation = (message) => new HttpError(400, 'VALIDATION_ERROR', message);
const unauthenticated = () => new HttpError(401, 'UNAUTHENTICATED', 'Please sign in.');
const REQUIRED = 'Please fill in all required fields.';


/** Blocks every request that has no valid session; sets `req.user`. */
export function requireAuth(db) {
  return (req, res, next) => {
    const user = getUserBySession(db, readCookie(req));
    if (!user) return next(unauthenticated());
    req.user = user;
    next();
  };
}

/** Validates a sign-up payload. @returns {{ok:true,value:object}|{ok:false,message:string}} */
export function validateSignup(body) {
  const b = body ?? {};
  const username = text(b.username);
  const name = text(b.name);
  const contact = text(b.contact);
  const businessName = text(b.businessName);
  const password = typeof b.password === 'string' ? b.password : '';

  if (!name || !contact || !username || !password) return { ok: false, message: REQUIRED };
  if ([name, businessName].some((s) => s.length > MAX_TEXT)) return { ok: false, message: REQUIRED };
  if (!validContact(contact)) return { ok: false, message: 'Please enter a valid contact number.' };
  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
    return { ok: false, message: 'Username must be 3-30 letters, numbers or underscores.' };
  }
  if (password.length < 8 || password.length > 72) return { ok: false, message: 'Password must be 8-72 characters.' };
  return { ok: true, value: { username, name, contact, businessName: businessName || null, password } };
}

// Compared against when the username is unknown, so both failures cost the same.
const DUMMY_HASH = hashPassword('not-a-real-password');

/** @param {{db: import('better-sqlite3').Database}} deps */
export function createAuthRouter({ db }) {
  const router = express.Router();

  const publicUser = (u) => ({
    id: u.id, username: u.username, name: u.name, contact: u.contact,
    businessName: u.businessName ?? null,
    role: u.role ?? 'user',
    hasStore: Boolean(findSellerByOwner(db, u.id)),
  });
  const startSession = (res, userId) => res.setHeader('Set-Cookie', sessionCookie(createSession(db, userId)));

  router.post('/signup', (req, res) => {
    const v = validateSignup(req.body);
    if (!v.ok) throw validation(v.message);
    const u = v.value;
    let id;
    try {
      id = Number(
        db
          .prepare('INSERT INTO users (username, password_hash, name, contact, business_name) VALUES (?, ?, ?, ?, ?)')
          .run(u.username, hashPassword(u.password), u.name, u.contact, u.businessName).lastInsertRowid,
      );
    } catch (err) {
      if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') throw new HttpError(409, 'USERNAME_TAKEN', 'That username is already taken.');
      throw err;
    }
    startSession(res, id);
    res.status(201).json({ user: publicUser({ id, ...u }) });
  });

  router.post('/login', (req, res) => {
    const username = text(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const row = db
      .prepare('SELECT id, username, password_hash AS hash, name, contact, role, business_name AS businessName FROM users WHERE username = ?')
      .get(username);
    const passwordOk = verifyPassword(password, row?.hash ?? DUMMY_HASH);
    if (!row || !passwordOk) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Wrong username or password.');
    startSession(res, row.id);
    res.json({ user: publicUser(row) });
  });

  router.post('/logout', (req, res) => {
    endSession(db, readCookie(req));
    res.setHeader('Set-Cookie', clearedCookie());
    res.json({ ok: true });
  });

  router.get('/me', (req, res, next) => {
    const user = getUserBySession(db, readCookie(req));
    if (!user) return next(unauthenticated());
    res.json({ user: publicUser(user) });
  });

  return router;
}
