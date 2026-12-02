import { once } from 'node:events';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db/database.js';
import { resetAndSeed } from '../src/db/seed.js';
import { AuthService } from '../src/services/authService.js';
import { TreeService } from '../src/services/treeService.js';

test('returns public suggestions with match paths', async () => {
  const result = await request('/groups/1/suggest?q=c');
  expect(result.status).toBe(200);
  expect(result.body).toMatchObject({ visitedCount: 9, totalMatches: 2, matches: [
    { name: 'Cyclops', path: [{ name: 'X-Men' }, { name: 'Professor X' }, { name: 'Cyclops' }] },
    { name: 'Cable', path: [{ name: 'X-Men' }, { name: 'Professor X' }, { name: 'Cyclops' }, { name: 'Cable' }] },
  ] });
});

test('returns a relationship route and field-specific validation errors', async () => {
  const result = await request('/groups/1/relate?a=Jean%20Grey&b=Hope%20Summers');
  expect(result).toMatchObject({ status: 200, body: { ancestor: { name: 'Professor X' }, distance: 4, kind: 'shared' } });
  expect(await request('/groups/1/relate?a=Storm&b=Magneto')).toEqual({ status: 404, body: {
    error: { code: 'NOT_FOUND', message: 'Character not found.', field: 'b' },
  } });
  expect(await request('/groups/1/relate?a=Storm')).toMatchObject({ status: 400, body: { error: { code: 'NAME_REQUIRED', field: 'b' } } });
});

const starterGroup = {
  name: 'Fantastic Four',
  characters: Array.from({ length: 6 }, (_, i) => ({ name: `Member ${i + 1}`, parentName: i ? 'Member 1' : 'Fantastic Four' })),
};

test('protects, persists and lists starter groups with rebuilt database IDs', async () => {
  await expectError(request('/groups', { method: 'POST', body: [] }), 401, 'UNAUTHORIZED');
  const login = await request('/auth/login', { method: 'POST', body: { username: 'demo', password: 'demo123' } });
  const options = { method: 'POST', token: login.body.token, body: starterGroup };
  const invalid = { ...starterGroup, characters: starterGroup.characters.map((row, index) => index === 1 ? { ...row, parentName: 'Member 3' } : row) };
  expect(await request('/groups', { ...options, body: invalid })).toMatchObject({ status: 400, body: { error: { code: 'PARENT_NOT_EARLIER', row: 2 } } });
  const created = await request('/groups', options);
  expect(created).toMatchObject({ status: 201, body: { group: { id: 4, name: 'Fantastic Four' }, totalNodes: 7, minNodes: 7 } });
  expect(created.body.tree.id).toBeGreaterThan(0);
  expect(created.body.paths[0].map(({ name }) => name)).toEqual(['Fantastic Four', 'Member 1', 'Member 2']);
  const listed = await request('/groups');
  expect(listed.body).toHaveLength(4);
  expect(listed.body).toContainEqual({ id: 4, name: 'Fantastic Four', totalNodes: 7 });
  await expectError(request('/groups', options), 409, 'GROUP_NAME_TAKEN');
  expect(new TreeService(db).getState(4)).toEqual(created.body);
});

test('rolls back a starter group when a later node insert fails', () => {
  const service = new TreeService(db);
  db.exec(`CREATE TRIGGER reject_starter_member BEFORE INSERT ON nodes WHEN NEW.name = 'Member 4'
    BEGIN SELECT RAISE(ABORT, 'Rejected starter member'); END;`);
  expect(() => service.createGroup(starterGroup, { id: 1 })).toThrow('Rejected starter member');
  expect(service.listGroups()).toHaveLength(3);
  expect(db.prepare('SELECT COUNT(*) FROM groups').pluck().get()).toBe(3);
  expect(db.prepare('SELECT COUNT(*) FROM nodes WHERE group_id = 4').pluck().get()).toBe(0);
});

test('checks persisted group names before row count even with an older forest registry', () => {
  const earlier = new TreeService(db);
  new TreeService(db).createGroup(starterGroup, { id: 1 });
  expect(() => earlier.createGroup({ name: starterGroup.name, characters: [] }, { id: 1 }))
    .toThrow(expect.objectContaining({ code: 'GROUP_NAME_TAKEN' }));
});

let db;
let server;
let baseUrl;

beforeEach(async () => {
  db = openDatabase(':memory:');
  resetAndSeed(db);
  const app = createApp({ treeService: new TreeService(db), authService: new AuthService(db) });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

afterEach(async () => {
  try {
    if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  } finally {
    db?.close();
  }
});

async function request(path, { method = 'GET', body, raw, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined || raw !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, { method, headers, body: raw ?? JSON.stringify(body) });
  return { status: response.status, body: response.status === 204 ? await response.text() : await response.json() };
}

async function expectError(pending, status, code, message) {
  const result = await pending;
  expect(result.status).toBe(status);
  expect(result.body).toEqual({ error: { code, message: message ?? expect.any(String) } });
}

test('lists public group summaries', async () => {
  expect(await request('/groups')).toEqual({ status: 200, body: [
    { id: 2, name: 'Avengers', totalNodes: 10 },
    { id: 3, name: 'Justice League', totalNodes: 9 },
    { id: 1, name: 'X-Men', totalNodes: 9 },
  ] });
});

test('returns a group tree state or a JSON missing-group error', async () => {
  const result = await request('/groups/1/tree');
  expect(result.status).toBe(200);
  expect(result.body).toMatchObject({ group: { id: 1, name: 'X-Men' }, tree: { name: 'X-Men' }, totalNodes: 9, minNodes: 7 });
  expect(result.body.paths).toHaveLength(4);
  await expectError(request('/groups/99/tree'), 404, 'GROUP_NOT_FOUND');
});

test('search returns DFS visits, path, profile, children, and delete eligibility', async () => {
  const hope = await request('/groups/1/search?name=%20hope%20%20%20SUMMERS%20');
  expect(hope.status).toBe(200);
  expect(hope.body).toMatchObject({
    found: true, visitedCount: 5, totalNodes: 9, isRoot: false, isLeaf: true, children: [],
    profile: { relationship: 'Raised by' }, canDelete: { allowed: true },
  });
  const expected = ['X-Men', 'Professor X', 'Cyclops', 'Cable', 'Hope Summers'];
  expect(hope.body.path.map(({ name }) => name)).toEqual(expected);
  expect(hope.body.visitOrder.map(({ name }) => name)).toEqual(expected);
  const cyclops = await request('/groups/1/search?name=Cyclops');
  expect(cyclops.body).toMatchObject({ children: [{ name: 'Cable' }], canDelete: { allowed: false, code: 'HAS_CHILDREN' } });
  const missing = await request('/groups/1/search?name=Magneto');
  expect(missing.status).toBe(200);
  expect(missing.body).toEqual({
    found: false, node: null, path: null, visitOrder: expect.any(Array), visitedCount: 9,
    totalNodes: 9, isRoot: null, isLeaf: null, children: [], profile: null, canDelete: null,
  });
  expect(missing.body.visitOrder).toHaveLength(9);
  await expectError(request('/groups/1/search?name='), 400, 'NAME_REQUIRED', 'Please enter a character name.');
});

test('returns a public path or the exact missing-character error', async () => {
  const result = await request('/groups/1/path?name=Jean%20Grey');
  expect(result.status).toBe(200);
  expect(result.body.path.map(({ name }) => name)).toEqual(['X-Men', 'Professor X', 'Jean Grey']);
  expect(result.body).toMatchObject({ visitedCount: 6, totalNodes: 9 });
  expect(result.body.visitOrder).toHaveLength(6);
  await expectError(request('/groups/1/path?name=Magneto'), 404, 'NOT_FOUND', 'Character not found.');
});

test('protects all mutations before body validation', async () => {
  const rows = db.prepare('SELECT * FROM nodes ORDER BY id');
  const saved = rows.all();
  await expectError(request('/groups/1/nodes', { method: 'POST', body: [] }), 401, 'UNAUTHORIZED');
  await expectError(request('/groups/1/nodes/Storm', { method: 'PATCH', body: {} }), 401, 'UNAUTHORIZED');
  await expectError(request('/groups/1/nodes/Storm', { method: 'DELETE' }), 401, 'UNAUTHORIZED');
  expect(rows.all()).toEqual(saved);
});

test('signs up and uses the account to add, edit, and delete a character', async () => {
  const signup = await request('/auth/signup', { method: 'POST', body: { username: 'Editor', password: 'password123' } });
  expect(signup).toMatchObject({ status: 201, body: { token: expect.any(String), username: 'editor' } });
  const { token } = signup.body;
  const created = await request('/groups/1/nodes', { method: 'POST', token, body: { name: 'Nightcrawler', parentName: 'Storm' } });
  expect(created).toMatchObject({ status: 201, body: {
    node: { name: 'Nightcrawler' }, path: [{ name: 'X-Men' }, { name: 'Storm' }, { name: 'Nightcrawler' }], totalNodes: 10,
  } });
  const edited = await request('/groups/1/nodes/Nightcrawler', { method: 'PATCH', token, body: { bio: 'Teleports' } });
  expect(edited).toMatchObject({ status: 200, body: { profile: { relationship: null, firstAppearance: null, bio: 'Teleports' }, totalNodes: 10 } });
  const deleted = await request('/groups/1/nodes/Nightcrawler', { method: 'DELETE', token });
  expect(deleted).toMatchObject({ status: 200, body: { deleted: created.body.node, totalNodes: 9 } });
});

test('returns the exact conflict message when another delete would go below the minimum', async () => {
  const login = await request('/auth/login', { method: 'POST', body: { username: 'DEMO', password: 'demo123' } });
  expect(login.status).toBe(200);
  const options = { method: 'DELETE', token: login.body.token };
  expect((await request('/groups/1/nodes/Hope%20Summers', options)).status).toBe(200);
  expect((await request('/groups/1/nodes/X-23', options)).body.totalNodes).toBe(7);
  await expectError(request('/groups/1/nodes/Storm', options), 409, 'MIN_NODES', 'Cannot delete: the tree must keep at least 7 nodes.');
});

test('returns JSON bad-request errors for malformed or oversized JSON', async () => {
  await expectError(request('/auth/signup', { method: 'POST', raw: '{' }), 400, 'BAD_REQUEST');
  await expectError(request('/auth/signup', { method: 'POST', body: { username: 'x'.repeat(21 * 1024) } }), 400, 'BAD_REQUEST');
});

test('rejects non-text names in authenticated requests', async () => {
  const login = await request('/auth/login', { method: 'POST', body: { username: 'demo', password: 'demo123' } });
  const { token } = login.body;
  await expectError(request('/groups/1/nodes', {
    method: 'POST', token, body: { name: { toString: null }, parentName: 'Storm' },
  }), 400, 'BAD_REQUEST');
  await expectError(request('/groups/1/nodes/Storm', {
    method: 'PATCH', token, body: { name: ['Tempest'] },
  }), 400, 'BAD_REQUEST');
});

test('returns a JSON not-found error for an unknown API route', async () => {
  await expectError(request('/nope'), 404, 'ROUTE_NOT_FOUND', 'Route not found.');
});

test('returns the current account and invalidates its token at logout', async () => {
  await expectError(request('/auth/me'), 401, 'UNAUTHORIZED');
  await expectError(request('/auth/login', { method: 'POST', body: { username: 'demo', password: 'wrong' } }), 401, 'INVALID_CREDENTIALS');
  const login = await request('/auth/login', { method: 'POST', body: { username: 'demo', password: 'demo123' } });
  const { token } = login.body;
  expect(await request('/auth/me', { token })).toEqual({ status: 200, body: { username: 'demo' } });
  expect(await request('/auth/logout', { method: 'POST', token })).toEqual({ status: 204, body: '' });
  await expectError(request('/auth/me', { token }), 401, 'UNAUTHORIZED');
});
