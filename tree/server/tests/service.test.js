import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { openDatabase } from '../src/db/database.js';
import { resetAndSeed } from '../src/db/seed.js';
import { AuthService } from '../src/services/authService.js';
import { TreeService } from '../src/services/treeService.js';
import { CharacterTree } from '../src/tree/CharacterTree.js';

const user = { id: 1, username: 'demo' };
let db;
let service;

beforeEach(() => {
  db = openDatabase(':memory:');
  resetAndSeed(db);
  service = new TreeService(db);
});

afterEach(() => {
  vi.restoreAllMocks();
  db?.close();
});

test('loads a sorted forest with a recursive count per group', () => {
  expect(service.listGroups()).toEqual([
    { id: 2, name: 'Avengers', totalNodes: 10 },
    { id: 3, name: 'Justice League', totalNodes: 9 },
    { id: 1, name: 'X-Men', totalNodes: 9 },
  ]);
});

test('a character name can be reused in another group', () => {
  expect(service.search(2, 'Storm').found).toBe(false);
  const added = service.addNode(2, { name: 'Storm', parentName: 'Avengers' }, user);
  expect(added.path.map(({ name }) => name)).toEqual(['Avengers', 'Storm']);
  expect(service.getState(1).totalNodes).toBe(9);
});

test('add persists structure, trimmed profile and authorship', () => {
  const author = new AuthService(db).signup('Writer', 'password123');
  const writer = new AuthService(db).verify(author.token);
  const { node } = service.addNode(1, {
    name: 'Beast', parentName: 'X-Men', relationship: ' Member of  ',
  }, writer);
  expect(new TreeService(db).search(1, 'Beast')).toMatchObject({
    found: true,
    path: [{ name: 'X-Men' }, { name: 'Beast' }],
    profile: { relationship: 'Member of', firstAppearance: null, bio: null },
  });
  expect(db.prepare('SELECT created_by, updated_by FROM nodes WHERE id = ?').get(node.id))
    .toEqual({ created_by: writer.id, updated_by: writer.id });
});

test('rename and edit persist and a blank field clears its value', () => {
  service.updateNode(1, 'Jean Grey', { name: 'Phoenix', bio: ' A powerful mutant. ', relationship: '  ' }, user);
  const restarted = new TreeService(db);
  expect(restarted.search(1, 'Jean Grey').found).toBe(false);
  expect(restarted.search(1, 'Phoenix').profile).toMatchObject({ bio: 'A powerful mutant.', relationship: null });
});

test('renaming the root changes the group name and preserves global uniqueness', () => {
  expect(() => service.updateNode(1, 'X-Men', { name: 'avengers' }, user)).toThrow(expect.objectContaining({ code: 'GROUP_NAME_TAKEN' }));
  const result = service.updateNode(1, 'X-Men', { name: 'Uncanny X-Men' }, user);
  expect(result.group).toEqual({ id: 1, name: 'Uncanny X-Men' });
  expect(service.listGroups().map(({ name }) => name)).toContain('Uncanny X-Men');
});

test('deleting a leaf persists across service instances', () => {
  const result = service.deleteNode(1, 'Hope Summers', user);
  expect(result.deleted.name).toBe('Hope Summers');
  expect(new TreeService(db).getState(1).totalNodes).toBe(8);
});

describe('failed validation preserves both database and tree', () => {
  test.each([
    ['DUPLICATE_NAME', (tree) => tree.addNode(1, { name: 'Storm', parentName: 'X-Men' }, user)],
    ['PARENT_REQUIRED', (tree) => tree.addNode(1, { name: 'Beast' }, user)],
    ['NOT_FOUND', (tree) => tree.addNode(1, { name: 'Beast', parentName: 'Missing' }, user)],
    ['INVALID_PROFILE', (tree) => tree.addNode(1, { name: 'Beast', parentName: 'X-Men', relationship: 'x'.repeat(61) }, user)],
    ['HAS_CHILDREN', (tree) => tree.deleteNode(1, 'Cyclops', user)],
    ['ROOT_PROTECTED', (tree) => tree.deleteNode(1, 'X-Men', user)],
    ['MIN_NODES', (tree) => tree.deleteNode(1, 'Storm', user), true],
    ['BAD_REQUEST', (tree) => tree.updateNode(1, 'Storm', {}, user)],
    ['BAD_REQUEST', (tree) => tree.updateNode(1, 'Storm', { name: ' Storm ' }, user)],
  ])('%s leaves state unchanged', (code, operation, atMinimum) => {
    if (atMinimum) {
      service.deleteNode(1, 'Hope Summers', user);
      service.deleteNode(1, 'X-23', user);
    }
    const before = service.getState(1);
    const rows = db.prepare('SELECT * FROM nodes ORDER BY id');
    const saved = rows.all();
    expect(() => operation(service)).toThrow(expect.objectContaining({ code }));
    expect(rows.all()).toEqual(saved);
    expect(service.getState(1)).toEqual(before);
  });
});

test('rebuilds memory from committed rows if applying an add fails', () => {
  vi.spyOn(CharacterTree.prototype, 'applyAdd').mockImplementationOnce(() => {
    throw new Error('Apply failed');
  });
  expect(() => service.addNode(1, { name: 'Beast', parentName: 'X-Men' }, user)).toThrow('Apply failed');
  expect(service.getState(1)).toEqual(new TreeService(db).getState(1));
  expect(service.search(1, 'Beast').found).toBe(true);
});

test('rebuilds after the transaction rejects a delete against a stale tree', () => {
  const other = new TreeService(db);
  other.deleteNode(1, 'Hope Summers', user);
  other.deleteNode(1, 'X-23', user);
  expect(() => service.deleteNode(1, 'Storm', user)).toThrow(expect.objectContaining({ code: 'MIN_NODES' }));
  expect(service.getState(1)).toEqual(other.getState(1));
});

test('a corrupt group is unavailable while healthy groups keep serving', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  db.pragma('foreign_keys = OFF');
  db.exec(`
    DELETE FROM nodes WHERE group_id = 3 AND parent_id IS NOT NULL
      AND id IN (SELECT parent_id FROM nodes WHERE group_id = 3)
  `);
  db.pragma('foreign_keys = ON');
  const reloaded = new TreeService(db);
  expect(() => reloaded.getState(3)).toThrow(expect.objectContaining({ code: 'TREE_UNAVAILABLE' }));
  expect(reloaded.getState(1).totalNodes).toBe(9);
  expect(reloaded.listGroups().map(({ id }) => id)).toEqual([2, 1]);
  expect(() => reloaded.updateNode(1, 'X-Men', { name: 'Justice League' }, user))
    .toThrow(expect.objectContaining({ code: 'GROUP_NAME_TAKEN' }));
  expect(reloaded.getState(1).group.name).toBe('X-Men');
});

test('signup validates in order and stores hashes, then login and logout manage sessions', () => {
  const auth = new AuthService(db);
  for (const [username, password, code] of [
    ['', '', 'CREDENTIALS_REQUIRED'],
    ['ab', 'short', 'INVALID_USERNAME'],
    ['DEMO', 'short', 'WEAK_PASSWORD'],
    ['DEMO', 'password123', 'USERNAME_TAKEN'],
  ]) {
    expect(() => auth.signup(username, password)).toThrow(expect.objectContaining({ code }));
  }
  const { token, username } = auth.signup('Reader_1', 'password123');
  expect(username).toBe('reader_1');
  expect(token).toMatch(/^[a-f0-9]{64}$/);
  expect(auth.verify(token)).toMatchObject({ username });
  expect(db.prepare('SELECT password_hash FROM users WHERE username = ?').pluck().get(username)).toMatch(/^scrypt\$/);
  const hash = createHash('sha256').update(token).digest('hex');
  const session = db.prepare('SELECT token_hash, expires_at FROM sessions').get();
  expect(session.token_hash).toBe(hash);
  expect(session.expires_at - Date.now()).toBeGreaterThan(7.99 * 60 * 60 * 1000);
  expect(() => auth.login('Reader_1', 'wrong')).toThrow(expect.objectContaining({ code: 'INVALID_CREDENTIALS' }));
  expect(() => auth.login('unknown', 'wrong')).toThrow(expect.objectContaining({ code: 'INVALID_CREDENTIALS' }));
  const login = auth.login('READER_1', 'password123');
  expect(auth.verify(login.token)).toMatchObject({ username });
  auth.logout(login.token);
  expect(auth.verify(login.token)).toBeNull();
  db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').run(Date.now() - 1, hash);
  expect(auth.verify(token)).toBeNull();
  expect(db.prepare('SELECT COUNT(*) FROM sessions').pluck().get()).toBe(0);
});

test('a character path survives closing and reopening the database file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pathway-m3-'));
  const path = join(dir, 'pathway.db');
  let fileDb;
  try {
    fileDb = openDatabase(path);
    resetAndSeed(fileDb);
    new TreeService(fileDb).addNode(1, { name: 'Rogue', parentName: 'Storm' }, user);
    fileDb.close();
    fileDb = openDatabase(path);
    const { path: refs } = new TreeService(fileDb).findPath(1, 'Rogue');
    expect(refs.map(({ name }) => name)).toEqual(['X-Men', 'Storm', 'Rogue']);
  } finally {
    if (fileDb?.open) fileDb.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
