import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../app.js';
import { openDb } from '../db/database.js';
import { init, stacks } from '../services/stackStore.js';

let server;
let base;

// Fresh in-memory database (seeded, admin/secret) and server for each test.
beforeEach(async () => {
  await init(openDb(':memory:'), { username: 'admin', password: 'secret' });
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
afterEach(() => server.close());

// A tiny client that keeps the session cookie between calls.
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

async function loggedIn(username = 'admin', password = 'secret') {
  const call = client();
  const res = await call('POST', '/admin/login', { username, password });
  assert.equal(res.status, 200);
  return call;
}

const comic = (title) => ({
  title, author: 'A', publisher: 'P', release_year: 2020,
  genre_id: stacks.genres.peek().id, category_id: stacks.categories.peek().id,
});

test('login: wrong password → 401, right → 200 without password_hash', async () => {
  const call = client();
  assert.equal((await call('POST', '/admin/login', { username: 'admin', password: 'nope' })).status, 401);
  assert.equal((await call('POST', '/admin/login', { username: 'ghost', password: 'secret' })).status, 401);
  const ok = await call('POST', '/admin/login', { username: 'admin', password: 'secret' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.username, 'admin');
  assert.equal('password_hash' in ok.body, false);
});

test('admin routes without a session → 401', async () => {
  const call = client();
  assert.equal((await call('GET', '/admin/admins')).status, 401);
  assert.equal((await call('POST', '/admin/genres', { name: 'Sci-Fi' })).status, 401);
  assert.equal((await call('DELETE', '/admin/comics/top')).status, 401);
});

test('logout ends the session', async () => {
  const call = await loggedIn();
  assert.equal((await call('POST', '/admin/logout')).status, 200);
  assert.equal((await call('GET', '/admin/admins')).status, 401);
});

test('admin list never includes password_hash; new admins are hashed', async () => {
  const call = await loggedIn();
  const pushed = await call('POST', '/admin/admins', { username: 'bob', password: 'pw' });
  assert.equal(pushed.status, 201);
  assert.equal('password_hash' in pushed.body.item, false);
  const list = await call('GET', '/admin/admins');
  assert.deepEqual(list.body.map((a) => a.username), ['bob', 'admin']);
  assert.ok(list.body.every((a) => !('password_hash' in a)));
  assert.notEqual(stacks.admins.peek().password_hash, 'pw');
  await loggedIn('bob', 'pw');
});

test('T-13: an admin cannot remove themselves or the last admin', async () => {
  const call = await loggedIn();
  const me = stacks.admins.peek().id;
  // Only admin, on top: pop and remove-by-id are both blocked.
  assert.equal((await call('DELETE', '/admin/admins/top')).status, 409);
  assert.equal((await call('DELETE', `/admin/admins/${me}`)).status, 409);

  // With a second admin, removing yourself is still blocked; removing the other works.
  await call('POST', '/admin/admins', { username: 'bob', password: 'pw' });
  assert.equal((await call('DELETE', `/admin/admins/${me}`)).status, 409);
  assert.equal((await call('DELETE', '/admin/admins/top')).status, 200);
  assert.equal(stacks.admins.size(), 1);
});

test('pop on an empty stack → 400 "Stack is empty"', async () => {
  const call = await loggedIn();
  while (!stacks.comics.isEmpty()) assert.equal((await call('DELETE', '/admin/comics/top')).status, 200);
  const res = await call('DELETE', '/admin/comics/top');
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Stack is empty');
});

test('T-03: a pushed comic is #1 in the public catalog', async () => {
  const call = await loggedIn();
  const res = await call('POST', '/admin/comics', comic('Comic X'));
  assert.equal(res.status, 201);
  assert.equal(res.body.warning, undefined);
  const catalog = await call('GET', '/comics');
  assert.equal(catalog.body[0].title, 'Comic X');
  assert.equal(catalog.body[0].position, 1);
});

test('duplicate comic title is pushed with a warning', async () => {
  const call = await loggedIn();
  const res = await call('POST', '/admin/comics', comic('akira'));
  assert.equal(res.status, 201);
  assert.match(res.body.warning, /already/i);
  assert.equal(stacks.comics.peek().title, 'akira');
});

test('edit keeps the position and returns steps; remove returns steps', async () => {
  const call = await loggedIn();
  const before = stacks.comics.toArray().map((c) => c.id);
  const target = before[3];
  const edit = await call('PUT', `/admin/comics/${target}`, { title: 'Renamed' });
  assert.equal(edit.status, 200);
  assert.equal(edit.body.item.title, 'Renamed');
  assert.equal(edit.body.steps.length, 7);
  assert.deepEqual(stacks.comics.toArray().map((c) => c.id), before);

  const del = await call('DELETE', `/admin/comics/${target}`);
  assert.equal(del.status, 200);
  assert.ok(Array.isArray(del.body.steps));
  assert.deepEqual(stacks.comics.toArray().map((c) => c.id), before.filter((id) => id !== target));
});

test('unknown id → 404; bad input → 400; duplicate genre name → 409', async () => {
  const call = await loggedIn();
  assert.equal((await call('DELETE', '/admin/genres/9999')).status, 404);
  assert.equal((await call('PUT', '/admin/genres/9999', { name: 'X' })).status, 404);
  assert.equal((await call('POST', '/admin/genres', { name: '' })).status, 400);
  assert.equal((await call('POST', '/admin/comics', { title: 'No fields' })).status, 400);
  const dup = await call('POST', '/admin/genres', { name: 'Action' });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error, 'Already exists');
  assert.equal(stacks.genres.peek().name, 'Romance');
});

test('removing a genre that comics use → 409, stack unchanged', async () => {
  const call = await loggedIn();
  const before = stacks.genres.toArray().map((g) => g.id);
  const used = stacks.comics.peek().genre_id;
  const res = await call('DELETE', `/admin/genres/${used}`);
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'In use by comics');
  assert.deepEqual(stacks.genres.toArray().map((g) => g.id), before);
});

test('push comic with a cover that is not JPG/PNG → 400, stack unchanged', async () => {
  const call = await loggedIn();
  const before = stacks.comics.size();
  const res = await call('POST', '/admin/comics', { ...comic('Bad cover'), cover: 'data:image/gif;base64,R0lGODlh' });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /JPG or PNG/);
  assert.equal(stacks.comics.size(), before);
});

test('seeded comics come with a cover path', async () => {
  const res = await (await fetch(`${base}/comics`)).json();
  assert.ok(res.every((c) => /^\/uploads\/seed\/[a-z0-9-]+\.jpg$/.test(c.cover_image)));
});
