import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const here = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
const defaultPath = path.join(here, '..', '..', 'data', 'comics.db');

// Tests set DB_PATH=':memory:' so they never touch the real file.
const dbPath = process.env.DB_PATH || defaultPath;

if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/** Creates any missing tables. Safe to run repeatedly. */
export function applySchema(database = db) {
  database.exec(schemaSql);
  if (!database.pragma('table_info(users)').some((c) => c.name === 'avatar')) {
    database.exec('ALTER TABLE users ADD COLUMN avatar TEXT');
  }
}

applySchema();
