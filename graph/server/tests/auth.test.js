import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../src/db/connection.js';
import { seedDatabase } from '../src/db/seed.js';
import { createGraphStore } from '../src/services/graphStore.js';
import { createApp } from '../src/app.js';
import { hashPassword, verifyPassword, createSession, getUserBySession, SESSION_MS } from '../src/services/auth.js';

let db, server, base;

beforeEach(async () => {
  db = openDb(':memory:');
  seedDatabase(db);
  const store = createGraphStore(db);
  store.rebuild();
  server = createApp({ db, graphStore: store }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterEach(() => new Promise((resolve) => server.close(resolve)));

const send = async (method, path, body, cookie) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json(), setCookie: res.headers.get('set-cookie') };
};
const account = (over = {}) => ({ username: 'ann_lee', password: 'secret123', name: 'Ann Lee', contact: '0917 123 4567', ...over });
const sid = (r) => r.setCookie.split(';')[0];

describe('passwords and sessions', () => {
  test('hashes are salted and verify only the right password', () => {
    const a = hashPassword('secret123');
    expect(a).not.toBe(hashPassword('secret123'));
    expect(a).not.toContain('secret123');
    expect(verifyPassword('secret123', a)).toBe(true);
    expect(verifyPassword('secret124', a)).toBe(false);
    expect(verifyPassword('x', 'garbage')).toBe(false);
  });

  test('an expired session is rejected and removed', () => {
    db.prepare("INSERT INTO users (username, password_hash, name, contact) VALUES ('ann', 'x', 'Ann', '0917000002')").run();
    const token = createSession(db, 1, 1000);
    expect(getUserBySession(db, token, 1000 + SESSION_MS - 1)?.username).toBe('ann');
    expect(getUserBySession(db, token, 1000 + SESSION_MS)).toBeNull();
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n).toBe(0);
  });
});

describe('auth API', () => {
  test('signup signs in with an HttpOnly cookie and never exposes the password', async () => {
    const r = await send('POST', '/api/auth/signup', account());
    expect(r.status).toBe(201);
    expect(r.body.user).toEqual({ id: 1, username: 'ann_lee', name: 'Ann Lee', contact: '0917 123 4567', businessName: null, hasStore: false });
    expect(r.setCookie).toMatch(/HttpOnly/);
    expect(r.setCookie).toMatch(/SameSite=Lax/);
    const me = await send('GET', '/api/auth/me', undefined, sid(r));
    expect(me.body.user.username).toBe('ann_lee');
    expect(JSON.stringify(r.body)).not.toMatch(/secret123|hash/i);
  });

  test('signup validation and duplicate usernames (case-insensitive)', async () => {
    const msg = async (over) => (await send('POST', '/api/auth/signup', account(over))).body.error?.message;
    expect(await msg({ name: '' })).toBe('Please fill in all required fields.');
    expect(await msg({ contact: 'abc' })).toBe('Please enter a valid contact number.');
    expect(await msg({ username: 'a b' })).toBe('Username must be 3-30 letters, numbers or underscores.');
    expect(await msg({ username: 'ab' })).toBe('Username must be 3-30 letters, numbers or underscores.');
    expect(await msg({ password: 'short' })).toBe('Password must be 8-72 characters.');
    expect((await send('POST', '/api/auth/signup', account())).status).toBe(201);
    const dup = await send('POST', '/api/auth/signup', account({ username: 'ANN_LEE' }));
    expect([dup.status, dup.body.error.code]).toEqual([409, 'USERNAME_TAKEN']);
  });

  test('login works, and unknown user and wrong password give the same answer', async () => {
    await send('POST', '/api/auth/signup', account());
    const ok = await send('POST', '/api/auth/login', { username: 'Ann_Lee', password: 'secret123' });
    expect(ok.status).toBe(200);
    const wrong = await send('POST', '/api/auth/login', { username: 'ann_lee', password: 'nope-nope' });
    const unknown = await send('POST', '/api/auth/login', { username: 'nobody', password: 'nope-nope' });
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.message).toBe('Wrong username or password.');
  });

  test('logout ends the session', async () => {
    const cookie = sid(await send('POST', '/api/auth/signup', account()));
    await send('POST', '/api/auth/logout', {}, cookie);
    const me = await send('GET', '/api/auth/me', undefined, cookie);
    expect([me.status, me.body.error.code]).toEqual([401, 'UNAUTHENTICATED']);
  });

  test('the gate: every data route needs a session, /health does not', async () => {
    for (const [method, path] of [['GET', '/api/graph'], ['GET', '/api/sellers'], ['POST', '/api/search'], ['POST', '/api/buyers'], ['POST', '/api/sellers'], ['POST', '/api/results']]) {
      const r = await send(method, path, method === 'POST' ? {} : undefined);
      expect([path, r.status, r.body.error.code]).toEqual([path, 401, 'UNAUTHENTICATED']);
    }
    expect((await send('GET', '/api/health')).status).toBe(200);
    const bogus = await send('GET', '/api/graph', undefined, 'sid=not-a-session');
    expect(bogus.status).toBe(401);
  });
});
