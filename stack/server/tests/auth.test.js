import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../app.js';
import { openDb } from '../db/database.js';
import { init, stacks } from '../services/stackStore.js';

let server;
let base;

beforeEach(async () => {
  await init(openDb(':memory:'), { username: 'admin', password: 'secret' });
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
afterEach(() => server.close());

function client() {
  let cookie = '';
  return async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
      body: body && JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
}

test('register makes a reader who is signed in and cannot use admin routes', async () => {
  const call = client();
  const reg = await call('POST', '/auth/register', { username: 'reader1', password: 'abcdef' });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.role, 'user');
  assert.equal(reg.body.password_hash, undefined);
  assert.equal((await call('GET', '/auth/me')).body.username, 'reader1');
  assert.equal((await call('GET', '/admin/comics')).status, 401);
});

test('register rejects short passwords and duplicate usernames', async () => {
  const call = client();
  assert.equal((await call('POST', '/auth/register', { username: 'abc', password: '123' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { username: 'dupe', password: 'abcdef' })).status, 201);
  assert.equal((await client()('POST', '/auth/register', { username: 'dupe', password: 'abcdef' })).status, 409);
});

test('login: the chosen role has to match the account', async () => {
  await client()('POST', '/auth/register', { username: 'reader2', password: 'abcdef' });
  assert.equal((await client()('POST', '/auth/login', { username: 'reader2', password: 'abcdef', role: 'admin' })).status, 403);
  assert.equal((await client()('POST', '/auth/login', { username: 'admin', password: 'secret', role: 'user' })).status, 403);
  assert.equal((await client()('POST', '/auth/login', { username: 'admin', password: 'nope', role: 'admin' })).status, 401);
  const ok = client();
  assert.equal((await ok('POST', '/auth/login', { username: 'admin', password: 'secret', role: 'admin' })).status, 200);
  assert.equal((await ok('GET', '/admin/comics')).status, 200);
});

test('a reader cannot log in through the admin endpoint', async () => {
  await client()('POST', '/auth/register', { username: 'reader3', password: 'abcdef' });
  assert.equal((await client()('POST', '/admin/login', { username: 'reader3', password: 'abcdef' })).status, 401);
});

test('import adds valid comics, creates new genres, reports bad and duplicate rows', async () => {
  const admin = client();
  await admin('POST', '/auth/login', { username: 'admin', password: 'secret', role: 'admin' });
  const before = stacks.comics.size();
  const res = await admin('POST', '/admin/import', {
    comics: [
      { title: 'Imported One', author: 'A', publisher: 'P', genre: 'Mystery', category: 'Manga', release_year: 2021, description: 'd' },
      { title: 'Imported One', author: 'A', publisher: 'P', genre: 'Mystery', category: 'Manga', release_year: 2021 },
      { title: '', author: 'A', publisher: 'P', genre: 'Action', category: 'Manga', release_year: 2021 },
    ],
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.imported, 1);
  assert.equal(res.body.skipped, 2);
  assert.equal(stacks.comics.size(), before + 1);
  assert.ok(stacks.genres.toArray().some((g) => g.name === 'Mystery'));
});

test('import needs an admin session', async () => {
  const reader = client();
  await reader('POST', '/auth/register', { username: 'reader4', password: 'abcdef' });
  assert.equal((await reader('POST', '/admin/import', { comics: [{}] })).status, 401);
});
