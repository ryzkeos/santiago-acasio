import { afterEach, beforeEach, expect, test } from 'vitest';
import { openDatabase } from '../src/db/database.js';
import {
  hashPassword, loadGroupIds, loadNodeRows, loadProfile, resetAndSeed, seedIfEmpty, verifyPassword,
} from '../src/db/seed.js';
import { SEED_USERS } from '../src/db/seedData.js';
import { CharacterTree } from '../src/tree/CharacterTree.js';
import { makeSeedTree } from './fixtures.js';

let db;

beforeEach(() => {
  db = openDatabase(':memory:');
});

afterEach(() => {
  db?.close();
});

function insertNode({
  groupId = 1, name = 'New Character', parentId = 1, relationship = null, firstAppearance = null, bio = null,
} = {}) {
  return db.prepare(`
    INSERT INTO nodes (group_id, name, normalized_name, parent_id, relationship, first_appearance, bio)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(groupId, name, name.toLowerCase(), parentId, relationship, firstAppearance, bio);
}

function groupTrees() {
  return loadGroupIds(db).map((id) => CharacterTree.fromRows(loadNodeRows(db, id)));
}

test('resetAndSeed inserts the three groups, their nodes, and one demo account', () => {
  expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
  resetAndSeed(db);
  expect(loadGroupIds(db)).toEqual([1, 2, 3]);
  const trees = groupTrees();
  expect(trees.map((tree) => tree.name)).toEqual(['X-Men', 'Avengers', 'Justice League']);
  expect(trees.map((tree) => tree.countNodes())).toEqual([9, 10, 9]);
  expect(trees[0].toJSON()).toEqual(makeSeedTree().toJSON());
  expect(db.prepare('SELECT username FROM users').pluck().all()).toEqual(['demo']);
});

test('Avengers and Justice League load with the expected root-to-leaf paths', () => {
  resetAndSeed(db);
  const [, avengers, justiceLeague] = groupTrees();
  const paths = (tree) => tree.getAllPaths().map((path) => path.map(({ name }) => name).join(' › '));
  expect(paths(avengers)).toEqual([
    'Avengers › Captain America › Falcon',
    'Avengers › Iron Man › Spider-Man',
    'Avengers › Thor',
    'Avengers › Black Widow › Hawkeye › Kate Bishop',
    'Avengers › Hulk',
  ]);
  expect(paths(justiceLeague)).toEqual([
    'Justice League › Superman › Supergirl',
    'Justice League › Batman › Nightwing',
    'Justice League › Wonder Woman',
    'Justice League › The Flash › Kid Flash',
    'Justice League › Aquaman',
  ]);
});

test('seedIfEmpty seeds once and preserves added nodes on later calls', () => {
  expect(seedIfEmpty(db)).toBe(true);
  insertNode({ name: 'Rogue' });
  const before = loadNodeRows(db, 1);

  expect(seedIfEmpty(db)).toBe(false);
  expect(loadNodeRows(db, 1)).toEqual(before);
  expect(before).toHaveLength(10);
  expect(groupTrees().map((tree) => tree.countNodes())).toEqual([10, 10, 9]);
});

test('seedIfEmpty preserves accounts and sessions even when there are no nodes', () => {
  const now = Date.now();
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)',
  ).run('local-user', hashPassword('local test password'), now);
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    'test-session-hash', lastInsertRowid, now,
  );

  expect(seedIfEmpty(db)).toBe(false);
  expect(loadGroupIds(db)).toEqual([]);
  expect(db.prepare('SELECT username FROM users').pluck().all()).toEqual(['local-user']);
  expect(db.prepare('SELECT user_id FROM sessions').pluck().all()).toEqual([lastInsertRowid]);
});

test('resetAndSeed clears edits and sessions and restarts the IDs', () => {
  resetAndSeed(db);
  const original = loadGroupIds(db).map((id) => loadNodeRows(db, id));
  insertNode({ name: 'Rogue' });
  const { lastInsertRowid: groupId } = db.prepare('INSERT INTO groups (created_at) VALUES (?)').run(Date.now());
  insertNode({ groupId, name: 'New Group', parentId: null });
  db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)').run(
    'local-user', hashPassword('local test password'), Date.now(),
  );
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    'test-session-hash', 2, Date.now(),
  );

  resetAndSeed(db);

  expect(loadGroupIds(db)).toEqual([1, 2, 3]);
  expect(loadGroupIds(db).map((id) => loadNodeRows(db, id))).toEqual(original);
  expect(db.prepare('SELECT id, username FROM users').all()).toEqual([{ id: 1, username: 'demo' }]);
  expect(db.prepare('SELECT COUNT(*) FROM sessions').pluck().get()).toBe(0);
});

test('a failed reset restores the prior data', () => {
  resetAndSeed(db);
  insertNode({ name: 'Rogue' });
  const before = loadNodeRows(db, 1);
  db.exec(`
    CREATE TRIGGER test_reject_seed BEFORE INSERT ON nodes
    BEGIN SELECT RAISE(ABORT, 'test insert failure'); END;
  `);

  expect(() => resetAndSeed(db)).toThrow('test insert failure');
  expect(loadNodeRows(db, 1)).toEqual(before);
  expect(loadGroupIds(db)).toEqual([1, 2, 3]);
  expect(db.prepare('SELECT COUNT(*) FROM users').pluck().get()).toBe(1);
});

test.each([
  ['a missing parent', () => insertNode({ parentId: 999 }), 'parent must belong to the same group'],
  ['a node in a missing group', () => insertNode({ groupId: 999, parentId: null }), 'FOREIGN KEY constraint failed'],
  ['a second root', () => insertNode({ parentId: null }), 'UNIQUE constraint failed: nodes.group_id'],
  ['a duplicate name within the group', () => insertNode({ name: 'sToRm' }), 'nodes.normalized_name'],
  ['a parent in a different group', () => insertNode({ groupId: 2 }), 'parent must belong to the same group'],
  ['reparenting', () => db.prepare('UPDATE nodes SET parent_id = ? WHERE id = ?').run(1, 9), 'node structure cannot change'],
  ['moving to another group', () => db.prepare('UPDATE nodes SET group_id = ? WHERE id = ?').run(2, 9), 'node structure cannot change'],
  ['deleting Cable with a child', () => db.prepare('DELETE FROM nodes WHERE id = ?').run(8), 'FOREIGN KEY constraint failed'],
  ['an empty name', () => insertNode({ name: '' }), 'CHECK constraint failed'],
  ['an oversized name', () => insertNode({ name: 'x'.repeat(41) }), 'CHECK constraint failed'],
  ['an oversized relationship', () => insertNode({ relationship: 'x'.repeat(61) }), 'CHECK constraint failed'],
  ['an oversized first appearance', () => insertNode({ firstAppearance: 'x'.repeat(61) }), 'CHECK constraint failed'],
  ['an oversized bio', () => insertNode({ bio: 'x'.repeat(281) }), 'CHECK constraint failed'],
])('SQLite rejects %s', (_label, operation, message) => {
  resetAndSeed(db);
  expect(operation).toThrow(message);
});

test('SQLite rejects a normalized root name already used by a different group', () => {
  resetAndSeed(db);
  const { lastInsertRowid: groupId } = db.prepare('INSERT INTO groups (created_at) VALUES (?)').run(Date.now());

  expect(() => insertNode({ groupId, name: 'x-men', parentId: null })).toThrow('nodes.normalized_name');
});

test('SQLite rejects a node referencing itself as its parent', () => {
  resetAndSeed(db);
  const replaceNode = db.prepare(`
    INSERT OR REPLACE INTO nodes (id, group_id, name, normalized_name, parent_id)
    VALUES (?, ?, ?, ?, ?)
  `);
  expect(() => replaceNode.run(9, 1, 'Hope Summers', 'hope summers', 9)).toThrow(
    'parent_id IS NULL OR parent_id <> id',
  );
});

test('group creators and node creators and editors must reference existing users', () => {
  resetAndSeed(db);
  const insertGroup = db.prepare('INSERT INTO groups (created_by, created_at) VALUES (?, ?)');
  expect(() => insertGroup.run(999, Date.now())).toThrow('FOREIGN KEY constraint failed');
  const insertNodeWithCreator = db.prepare(`
    INSERT INTO nodes (group_id, name, normalized_name, parent_id, created_by)
    VALUES (?, ?, ?, ?, ?)
  `);
  expect(() => insertNodeWithCreator.run(1, 'Rogue', 'rogue', 1, 999)).toThrow('FOREIGN KEY constraint failed');
  const updateEditor = db.prepare('UPDATE nodes SET updated_by = ? WHERE id = ?');
  expect(() => updateEditor.run(999, 9)).toThrow('FOREIGN KEY constraint failed');
});

test('session owners must exist, and deleting one removes their sessions', () => {
  const now = Date.now();
  const insertSession = db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
  expect(() => insertSession.run('test-session-hash', 1, now)).toThrow('FOREIGN KEY constraint failed');

  const insertUser = db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)');
  const passwordHash = hashPassword('local test password');
  const { lastInsertRowid } = insertUser.run('local-user', passwordHash, now);
  expect(() => insertUser.run('local-user', passwordHash, now)).toThrow('users.username');
  insertSession.run('test-session-hash', lastInsertRowid, now);
  expect(() => insertSession.run('test-session-hash', lastInsertRowid, now)).toThrow('sessions.token_hash');

  db.prepare('DELETE FROM users WHERE id = ?').run(lastInsertRowid);
  expect(db.prepare('SELECT COUNT(*) FROM sessions').pluck().get()).toBe(0);
});

test('profiles are loaded by ID and seed rows carry creator metadata', () => {
  resetAndSeed(db);
  expect(loadProfile(db, 9)).toEqual({
    relationship: 'Raised by',
    firstAppearance: 'Messiah Complex (2007)',
    bio: 'Mutant raised in the future by Cable, who kept her hidden from those hunting her.',
  });
  expect(loadProfile(db, 1).relationship).toBeNull();
  expect(db.prepare('SELECT created_by, updated_at FROM nodes WHERE id = ?').get(9)).toEqual({
    created_by: 1,
    updated_at: expect.any(Number),
  });
});

test('password hashes contain a random salt and only verify the matching password', () => {
  resetAndSeed(db);
  const demo = SEED_USERS[0];
  const hash = db.prepare('SELECT password_hash FROM users WHERE username = ?').pluck().get(demo.username);

  expect(hash).toMatch(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  expect(hashPassword(demo.password)).not.toBe(hash);
  expect(verifyPassword(demo.password, hash)).toBe(true);
  expect(verifyPassword('incorrect password', hash)).toBe(false);
  expect(verifyPassword(demo.password, 'scrypt$ff$abcd')).toBe(false);
  expect(verifyPassword(demo.password, hash + '$extra')).toBe(false);
});
