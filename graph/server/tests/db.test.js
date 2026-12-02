import { describe, test, expect, beforeEach, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import Database from 'better-sqlite3';
import { openDb } from '../src/db/connection.js';
import { seedDatabase } from '../src/db/seed.js';
import { insertSellerWithListingsAndEdges, listSellers, listEdges } from '../src/db/repo.js';
import { buildGraphFromDb } from '../src/services/graphStore.js';
import { normalizeTitle } from '../src/services/titles.js';

const count = (db, table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cbf-'));
afterAll(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

let db;
beforeEach(() => {
  db = openDb(':memory:');
  seedDatabase(db);
});

describe('schema', () => {
  test('creates all 7 tables and reopening a file keeps data', () => {
    const names = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all()
      .map((r) => r.name)
      .sort();
    expect(names).toEqual(['buyers', 'edges', 'listings', 'saved_results', 'sellers', 'sessions', 'users']);

    const file = path.join(tmpDir, 'reopen.db');
    const first = openDb(file);
    seedDatabase(first);
    first.close();
    const second = openDb(file);
    expect(count(second, 'sellers')).toBe(8);
    second.close();
  });
});

describe('account columns', () => {
  const cols = (d, t) => d.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);

  test('fresh databases have the owner columns', () => {
    expect(cols(db, 'buyers')).toContain('user_id');
    expect(cols(db, 'sellers')).toContain('owner_user_id');
  });

  test('an old-schema database gains the columns when opened', () => {
    const file = path.join(tmpDir, 'old.db');
    const raw = new Database(file);
    raw.exec(`CREATE TABLE sellers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL, address TEXT NOT NULL,
      business_name TEXT NOT NULL, business_key TEXT NOT NULL UNIQUE, x INTEGER NOT NULL, y INTEGER NOT NULL,
      auto_connect INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE buyers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL, business_name TEXT,
      looking_for_1 TEXT NOT NULL, looking_for_2 TEXT, x INTEGER NOT NULL, y INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')));
      INSERT INTO sellers (name, contact, address, business_name, business_key, x, y) VALUES ('A','0917000001','a','Shop','shop',1,1);`);
    raw.close();
    const migrated = openDb(file);
    expect(cols(migrated, 'sellers')).toContain('owner_user_id');
    expect(cols(migrated, 'buyers')).toContain('user_id');
    expect(count(migrated, 'sellers')).toBe(1);
    migrated.close();
  });

  test('an old database with the 0-1000 / 0-600 pin limits is rebuilt without them, keeping its data', () => {
    const file = path.join(tmpDir, 'limits.db');
    const raw = new Database(file);
    raw.exec(`CREATE TABLE sellers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL, address TEXT NOT NULL,
      business_name TEXT NOT NULL, business_key TEXT NOT NULL UNIQUE,
      x INTEGER NOT NULL CHECK (x BETWEEN 0 AND 1000), y INTEGER NOT NULL CHECK (y BETWEEN 0 AND 600),
      auto_connect INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE listings (id INTEGER PRIMARY KEY, seller_id INTEGER NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
      title TEXT NOT NULL, title_key TEXT NOT NULL, price REAL NOT NULL, UNIQUE (seller_id, title_key));
      CREATE TABLE buyers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL, business_name TEXT,
      looking_for_1 TEXT NOT NULL, looking_for_2 TEXT,
      x INTEGER NOT NULL CHECK (x BETWEEN 0 AND 1000), y INTEGER NOT NULL CHECK (y BETWEEN 0 AND 600),
      created_at TEXT NOT NULL DEFAULT (datetime('now')));
      INSERT INTO sellers (name, contact, address, business_name, business_key, x, y) VALUES ('A','0917000001','a','Shop','shop',10,20);
      INSERT INTO listings (seller_id, title, title_key, price) VALUES (1, 'Batman #1', 'batman #1', 100);
      INSERT INTO buyers (name, contact, looking_for_1, x, y) VALUES ('B','0917000002','Batman #1',5,6);`);
    expect(() => raw.prepare("INSERT INTO buyers (name, contact, looking_for_1, x, y) VALUES ('C','0917000003','x',-1,0)").run()).toThrow(/CHECK/);
    raw.close();

    const migrated = openDb(file);
    expect(migrated.prepare('SELECT x, y FROM sellers WHERE id = 1').get()).toEqual({ x: 10, y: 20 });
    expect(migrated.prepare('SELECT COUNT(*) AS n FROM listings WHERE seller_id = 1').get().n).toBe(1);
    expect(migrated.prepare('SELECT x, y FROM buyers WHERE id = 1').get()).toEqual({ x: 5, y: 6 });
    migrated.prepare("INSERT INTO buyers (name, contact, looking_for_1, x, y) VALUES ('C','0917000003','x',-250000,3900000)").run();
    migrated
      .prepare("INSERT INTO sellers (name, contact, address, business_name, business_key, x, y) VALUES ('D','0917000004','d','Far','far',-5000,90000)")
      .run();
    expect(migrated.pragma('foreign_key_check')).toEqual([]);
    expect(() => migrated.prepare("INSERT INTO listings (seller_id, title, title_key, price) VALUES (99, 'x', 'x', 1)").run()).toThrow(/FOREIGN KEY/);
    expect(migrated.pragma('foreign_keys', { simple: true })).toBe(1);
    migrated.close();

    const again = openDb(file); // reopening a migrated database changes nothing
    expect(count(again, 'sellers')).toBe(2);
    again.close();
  });

  test('one account cannot own two stores', () => {
    db.prepare("INSERT INTO users (username, password_hash, name, contact) VALUES ('ann', 'x', 'Ann', '0917000002')").run();
    const add = (key) =>
      db
        .prepare(
          `INSERT INTO sellers (name, contact, address, business_name, business_key, x, y, owner_user_id)
           VALUES ('A', '0917000002', 'a', ?, ?, 900, 500, 1)`,
        )
        .run(key, key);
    add('one');
    expect(() => add('two')).toThrow(/UNIQUE/);
  });
});

describe('seed', () => {
  test('inserts the expected counts', () => {
    expect(count(db, 'sellers')).toBe(8);
    expect(count(db, 'edges')).toBe(10);
    expect(count(db, 'listings')).toBe(15);
    expect(count(db, 'buyers')).toBe(1);
  });

  test('seeding twice resets rather than duplicating', () => {
    seedDatabase(db);
    expect(count(db, 'sellers')).toBe(8);
    expect(count(db, 'edges')).toBe(10);
  });

  test('listSellers and listEdges return ordered, shaped rows', () => {
    const sellers = listSellers(db);
    expect(sellers.map((s) => s.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(sellers[0].listings).toEqual([
      { title: 'Spider-Man #1', price: 250 },
      { title: 'X-Men #1', price: 280 },
    ]);
    expect(sellers[7].autoConnect).toBe(false);
    expect(sellers[0].autoConnect).toBe(true);
    expect(listEdges(db)[0]).toEqual({ aId: 1, bId: 5, km: 2.6 });
  });
});

describe('constraints', () => {
  test('business_key is unique after normalization', () => {
    expect(() =>
      insertSellerWithListingsAndEdges(
        db,
        { name: 'X', contact: '0917 000 0000', address: 'A', businessName: '  panelhouse   COMICS ', businessKey: normalizeTitle('  panelhouse   COMICS '), x: 10, y: 10 },
        [{ title: 'T', titleKey: 't', price: 1 }],
        [],
      ),
    ).toThrow(/UNIQUE/);
  });

  test('edges reject reversed order, self-loops and non-positive km', () => {
    const add = db.prepare('INSERT INTO edges (a_id, b_id, km) VALUES (?, ?, ?)');
    expect(() => add.run(3, 1, 1)).toThrow(/CHECK/);
    expect(() => add.run(2, 2, 1)).toThrow(/CHECK/);
    expect(() => add.run(1, 2, 0)).toThrow(/CHECK/);
  });

  test('a failed transaction leaves no seller behind', () => {
    const before = count(db, 'sellers');
    expect(() =>
      insertSellerWithListingsAndEdges(
        db,
        { name: 'Y', contact: '0917 000 0001', address: 'A', businessName: 'Rollback Shop', businessKey: 'rollback shop', x: 10, y: 10 },
        [{ title: 'Bad', titleKey: 'bad', price: 0 }],
        [],
      ),
    ).toThrow();
    expect(count(db, 'sellers')).toBe(before);
    expect(count(db, 'listings')).toBe(15);
  });

  test('insertSellerWithListingsAndEdges stores edges as (min, max)', () => {
    const id = insertSellerWithListingsAndEdges(
      db,
      { name: 'Maria', contact: '0917 555 0142', address: 'A', businessName: 'Kapow Corner II', businessKey: 'kapow corner ii', x: 110, y: 40 },
      [{ title: 'Watchmen #1', titleKey: 'watchmen #1', price: 550 }],
      [{ otherId: 3, km: 2.4 }],
    );
    expect(id).toBe(9);
    expect(listEdges(db).at(-1)).toEqual({ aId: 3, bId: 9, km: 2.4 });
  });
});

describe('buildGraphFromDb', () => {
  test('mirrors the seeded tables', () => {
    const g = buildGraphFromDb(db);
    expect(g.vertexCount).toBe(8);
    expect(g.edgeCount).toBe(10);
    expect(g.hasEdge('S4', 'S6')).toBe(true);
    expect(g.adjacency.get('S4').get('S6')).toBe(4.6);
    expect(g.getNeighbors('S8')).toEqual([]);
    expect(g.data.get('S1')).toMatchObject({ sellerId: 1, x: 776, y: 110, businessName: 'Panelhouse Comics', autoConnect: true });
  });
});

describe('seed CLI', () => {
  const run = (args, dbPath) =>
    spawnSync(process.execPath, ['server/src/db/seed.js', ...args], {
      env: { ...process.env, DB_PATH: dbPath },
      encoding: 'utf8',
    });

  test('refuses without --reset and exits 1', () => {
    const dbPath = path.join(tmpDir, 'refuse.db');
    const r = run([], dbPath);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Refusing to run');
    expect(fs.existsSync(dbPath)).toBe(false);
  });

  test('with --reset warns and seeds a temp database', () => {
    const dbPath = path.join(tmpDir, 'cli.db');
    const r = run(['--reset'], dbPath);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('WARNING: Resetting');
    expect(r.stdout).toContain('Seeded 8 sellers, 10 routes, 15 listings, 1 buyer.');
    const check = openDb(dbPath);
    expect(count(check, 'sellers')).toBe(8);
    check.close();
  });
});
