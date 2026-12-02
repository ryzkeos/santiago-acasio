import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../db/database.js';
import { loadStack, saveStack } from '../services/persistence.js';
import { buildStack, removeById } from '../services/stackOps.js';
import * as store from '../services/stackStore.js';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const names = (s) => s.toArray().map((x) => x.name);
const positions = (db, table) =>
  db.prepare(`SELECT name, stack_position FROM ${table} ORDER BY stack_position`).all()
    .map((r) => [r.name, r.stack_position]);

// Bottom first: Action at the bottom, Drama on top.
const genres = () => buildStack(['Action', 'Comedy', 'Horror', 'Drama'].map((name) => ({ name })));

test('empty tables load as empty stacks', () => {
  const db = openDb(':memory:');
  for (const table of ['comics', 'genres', 'categories', 'admins']) {
    const s = loadStack(db, table);
    assert.equal(s.isEmpty(), true);
  }
});

test('saveStack gives new items the id SQLite assigned', () => {
  const db = openDb(':memory:');
  const s = genres();
  saveStack(db, 'genres', s);
  const ids = s.toArray().map((x) => x.id);
  assert.ok(ids.every(Number.isInteger));
  assert.equal(new Set(ids).size, 4);
});

test('T-07: save then load gives the same toArray() (top first)', () => {
  const db = openDb(':memory:');
  const s = genres();
  saveStack(db, 'genres', s);
  const loaded = loadStack(db, 'genres');
  assert.deepEqual(names(loaded), ['Drama', 'Horror', 'Comedy', 'Action']);
  assert.deepEqual(loaded.toArray().map((x) => x.id), s.toArray().map((x) => x.id));
  assert.deepEqual(positions(db, 'genres'), [['Action', 1], ['Comedy', 2], ['Horror', 3], ['Drama', 4]]);
});

test('remove mid-stack, save, load → positions 1…n with no gaps, row deleted', () => {
  const db = openDb(':memory:');
  const s = genres();
  saveStack(db, 'genres', s);
  const comedy = s.toArray().find((x) => x.name === 'Comedy');
  removeById(s, comedy.id);
  saveStack(db, 'genres', s);
  assert.deepEqual(positions(db, 'genres'), [['Action', 1], ['Horror', 2], ['Drama', 3]]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM genres WHERE id = ?').get(comedy.id).n, 0);
  assert.deepEqual(names(loadStack(db, 'genres')), ['Drama', 'Horror', 'Action']);
});

test('remove the last item, save, load → empty stack, row deleted, no SQL error', () => {
  const db = openDb(':memory:');
  const s = buildStack([{ name: 'Action' }]);
  saveStack(db, 'genres', s);
  s.pop();
  assert.doesNotThrow(() => saveStack(db, 'genres', s));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM genres').get().n, 0);
  assert.equal(loadStack(db, 'genres').isEmpty(), true);
});

test('saving an edited item updates its row instead of adding one', () => {
  const db = openDb(':memory:');
  const s = genres();
  saveStack(db, 'genres', s);
  const top = s.pop();
  s.push({ ...top, name: 'Thriller' });
  saveStack(db, 'genres', s);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM genres').get().n, 4);
  assert.deepEqual(names(loadStack(db, 'genres')), ['Thriller', 'Horror', 'Comedy', 'Action']);
});

test('saveStack rejects a table name that is not on the fixed list', () => {
  const db = openDb(':memory:');
  assert.throws(() => saveStack(db, 'genres; DROP TABLE comics', genres()));
  assert.throws(() => loadStack(db, 'sqlite_master'));
});

test('a failed save rolls back the database', () => {
  const db = openDb(':memory:');
  const s = genres();
  saveStack(db, 'genres', s);
  s.push({ name: 'x'.repeat(51) }); // breaks the length CHECK
  assert.throws(() => saveStack(db, 'genres', s));
  assert.deepEqual(positions(db, 'genres'), [['Action', 1], ['Comedy', 2], ['Horror', 3], ['Drama', 4]]);
});

test('init() seeds empty tables: 10 comics, 7 genres, 5 categories, 1 admin', async () => {
  const db = openDb(':memory:');
  await store.init(db, { username: 'admin', password: 'secret' });
  assert.equal(store.stacks.comics.size(), 10);
  assert.equal(store.stacks.genres.size(), 7);
  assert.equal(store.stacks.categories.size(), 5);
  assert.equal(store.stacks.admins.size(), 1);
  const admin = store.stacks.admins.peek();
  assert.equal(admin.username, 'admin');
  assert.notEqual(admin.password_hash, 'secret');
  // Every seeded comic points at a real genre and category.
  const genreIds = new Set(store.stacks.genres.toArray().map((g) => g.id));
  const categoryIds = new Set(store.stacks.categories.toArray().map((c) => c.id));
  for (const c of store.stacks.comics.toArray()) {
    assert.ok(genreIds.has(c.genre_id));
    assert.ok(categoryIds.has(c.category_id));
  }
});

test('init() on a filled database loads it without seeding again (restart)', async () => {
  const db = openDb(':memory:');
  await store.init(db, { username: 'admin', password: 'secret' });
  const before = store.stacks.comics.toArray().map((c) => c.id);
  await store.init(db, { username: 'admin', password: 'secret' });
  assert.deepEqual(store.stacks.comics.toArray().map((c) => c.id), before);
  assert.equal(store.stacks.admins.size(), 1);
});

test('change() saves the stack after the change', async () => {
  const db = openDb(':memory:');
  await store.init(db, { username: 'admin', password: 'secret' });
  store.change('genres', (s) => s.push({ name: 'Mystery' }));
  assert.equal(store.stacks.genres.peek().name, 'Mystery');
  assert.equal(loadStack(db, 'genres').peek().name, 'Mystery');
});

test('change() returns what fn returns', async () => {
  const db = openDb(':memory:');
  await store.init(db, { username: 'admin', password: 'secret' });
  const target = store.stacks.comics.toArray()[2];
  const result = store.change('comics', (s) => removeById(s, target.id));
  assert.equal(result.removed.id, target.id);
  assert.ok(Array.isArray(result.steps));
});

test('a failed change() leaves no unsaved id on restored or new items', async () => {
  const db = openDb(':memory:');
  await store.init(db, { username: 'admin', password: 'secret' });
  const sizeBefore = store.stacks.genres.size();
  const ok1 = { name: 'Mystery' };
  const ok2 = { name: 'Fantasy' };
  // Valid items on both sides of the bad one, so at least one INSERT runs before
  // the failure whichever way saveStack walks the stack.
  assert.throws(() => store.change('genres', (s) => {
    s.push(ok1);
    s.push({ name: 'x'.repeat(51) });
    s.push(ok2);
  }));
  assert.equal(store.stacks.genres.size(), sizeBefore);
  assert.ok(store.stacks.genres.toArray().every((g) => Number.isInteger(g.id)));
  assert.equal(ok1.id, undefined);
  assert.equal(ok2.id, undefined);
});

test('a failed change() restores the in-memory stack from its snapshot', async () => {
  const db = openDb(':memory:');
  await store.init(db, { username: 'admin', password: 'secret' });
  const snapshot = store.stacks.genres.toArray();
  assert.throws(() => store.change('genres', (s) => {
    s.pop();
    s.push({ name: 'x'.repeat(51) });
  }));
  assert.deepEqual(store.stacks.genres.toArray(), snapshot);
  assert.deepEqual(names(loadStack(db, 'genres')), snapshot.map((x) => x.name));
});

test('cover_image is saved and reloaded; an old comics table gets the column', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'cbis-db-')), 'old.db');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE comics (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT NOT NULL,
    publisher TEXT NOT NULL, genre_id INTEGER NOT NULL, category_id INTEGER NOT NULL, release_year INTEGER NOT NULL,
    description TEXT, stack_position INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  old.close();

  const db = openDb(file); // adds cover_image
  db.exec("INSERT INTO genres (name, stack_position) VALUES ('Action', 1)");
  db.exec("INSERT INTO categories (name, stack_position) VALUES ('Manga', 1)");
  const s = buildStack([{ title: 'T', author: 'A', publisher: 'P', genre_id: 1, category_id: 1,
    release_year: 2020, description: null, cover_image: '/uploads/x.png' }]);
  saveStack(db, 'comics', s);
  assert.equal(loadStack(db, 'comics').peek().cover_image, '/uploads/x.png');
  db.close();
});
