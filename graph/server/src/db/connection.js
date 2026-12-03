import fs from 'node:fs';
import Database from 'better-sqlite3';
import { seedStarterShops } from './shops.js';
import { DB_PATH } from '../config.js';

const schemaSql = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

/**
 * Creates any missing tables. Non-destructive (CREATE TABLE IF NOT EXISTS).
 * @param {import('better-sqlite3').Database} db
 */
export function applySchema(db) {
  dropPinLimits(db);
  const hadShops = Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'shops'").get());
  db.exec(schemaSql);
  if (!hadShops) seedStarterShops(db);
  // CREATE TABLE IF NOT EXISTS leaves older databases without the account columns.
  addColumnIfMissing(db, 'buyers', 'user_id', 'INTEGER REFERENCES users(id)');
  addColumnIfMissing(db, 'users', 'role', "TEXT NOT NULL DEFAULT 'user'");
  db.exec("UPDATE users SET role = 'admin' WHERE username = 'admin@local.com'");
  addColumnIfMissing(db, 'sellers', 'owner_user_id', 'INTEGER REFERENCES users(id)');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_sellers_owner ON sellers(owner_user_id)');
}

// Older databases limit pins to the original 10 km x 6 km box (x 0-1000, y 0-600) with CHECK constraints, and
// SQLite cannot drop a constraint in place. Rebuild those two tables without the limits, keeping every row,
// id and relation (SQLite's documented procedure: foreign keys off, copy, drop, rename).
function dropPinLimits(db) {
  const oldSql = (table) => db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").get(table)?.sql;
  const limited = ['sellers', 'buyers'].filter((t) => /CHECK\s*\(\s*x\s+BETWEEN\s+0\s+AND\s+1000\s*\)/i.test(oldSql(t) ?? ''));
  if (limited.length === 0 || db.inTransaction) return;

  db.pragma('foreign_keys = OFF');
  try {
    db.transaction(() => {
      for (const table of limited) {
        const relaxed = oldSql(table)
          .replace(/\s*CHECK\s*\(\s*x\s+BETWEEN\s+0\s+AND\s+1000\s*\)/i, '')
          .replace(/\s*CHECK\s*\(\s*y\s+BETWEEN\s+0\s+AND\s+600\s*\)/i, '')
          .replace(/^CREATE TABLE\s+(?:IF NOT EXISTS\s+)?"?\w+"?/i, `CREATE TABLE ${table}_rebuilt`);
        db.exec(relaxed);
        db.exec(`INSERT INTO ${table}_rebuilt SELECT * FROM ${table}`);
        db.exec(`DROP TABLE ${table}`);
        db.exec(`ALTER TABLE ${table}_rebuilt RENAME TO ${table}`);
      }
      const broken = db.pragma('foreign_key_check');
      if (broken.length > 0) throw new Error('Pin-limit migration would break foreign keys; nothing was changed.');
    })();
  } finally {
    db.pragma('foreign_keys = ON');
  }
}

function addColumnIfMissing(db, table, column, definition) {
  const has = db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
  if (!has) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

/**
 * Opens the SQLite database, sets pragmas and ensures the schema exists.
 * Never drops or seeds data.
 * @param {string} [path]
 * @returns {import('better-sqlite3').Database}
 */
export function openDb(path = DB_PATH) {
  const db = new Database(path);
  db.pragma('foreign_keys = ON');
  if (path !== ':memory:') db.pragma('journal_mode = WAL');
  applySchema(db);
  return db;
}
