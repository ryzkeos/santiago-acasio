import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';

const schema = `
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS proposals (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id         INTEGER NOT NULL REFERENCES groups(id),
    name             TEXT NOT NULL,
    parent_name      TEXT NOT NULL,
    relationship     TEXT,
    first_appearance TEXT,
    bio              TEXT,
    status           TEXT NOT NULL DEFAULT 'pending',
    created_by       INTEGER REFERENCES users(id),
    created_at       INTEGER NOT NULL,
    decided_by       INTEGER REFERENCES users(id),
    decided_at       INTEGER
  );
  CREATE TABLE IF NOT EXISTS groups (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    created_by INTEGER REFERENCES users(id),
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS nodes (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id         INTEGER NOT NULL REFERENCES groups(id),
    name             TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
    normalized_name  TEXT NOT NULL,
    parent_id        INTEGER REFERENCES nodes(id),
    relationship     TEXT CHECK (relationship IS NULL OR length(relationship) <= 60),
    first_appearance TEXT CHECK (first_appearance IS NULL OR length(first_appearance) <= 60),
    bio              TEXT CHECK (bio IS NULL OR length(bio) <= 280),
    created_by       INTEGER REFERENCES users(id),
    updated_by       INTEGER REFERENCES users(id),
    updated_at       INTEGER,
    UNIQUE (group_id, normalized_name),
    CHECK (parent_id IS NULL OR parent_id <> id)
  );
  CREATE INDEX IF NOT EXISTS idx_nodes_parent ON nodes(parent_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_nodes_one_root_per_group ON nodes(group_id) WHERE parent_id IS NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_nodes_unique_group_name ON nodes(normalized_name) WHERE parent_id IS NULL;
  CREATE TRIGGER IF NOT EXISTS trg_nodes_parent_same_group BEFORE INSERT ON nodes
  WHEN NEW.parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM nodes WHERE id = NEW.parent_id AND group_id = NEW.group_id
  )
  BEGIN SELECT RAISE(ABORT, 'parent must belong to the same group'); END;
  CREATE TRIGGER IF NOT EXISTS trg_nodes_structure_fixed BEFORE UPDATE OF parent_id, group_id ON nodes
  BEGIN SELECT RAISE(ABORT, 'node structure cannot change'); END;
`;

export function openDatabase(path = process.env.DB_PATH || 'data/pathway.db') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });

  const db = new Database(path);
  try {
    db.pragma('foreign_keys = ON');
    if (path !== ':memory:') db.pragma('journal_mode = WAL');
    db.exec(schema);
    const columns = db.prepare('PRAGMA table_info(users)').all().map(({ name }) => name);
    if (!columns.includes('role')) db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
    if (!columns.includes('display_name')) db.exec('ALTER TABLE users ADD COLUMN display_name TEXT');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
