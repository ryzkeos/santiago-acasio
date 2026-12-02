import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

// Open (or create) the SQLite file and make sure the tables exist. ':memory:' works for tests.
export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(schema);
  // Databases made before covers existed: add the column once.
  const columns = db.prepare('PRAGMA table_info(comics)').all().map((c) => c.name);
  if (!columns.includes('cover_image')) db.exec('ALTER TABLE comics ADD COLUMN cover_image TEXT');
  if (!columns.includes('story')) db.exec('ALTER TABLE comics ADD COLUMN story TEXT');
  if (!columns.includes('characters')) db.exec('ALTER TABLE comics ADD COLUMN characters TEXT');
  const accountColumns = db.prepare('PRAGMA table_info(admins)').all().map((c) => c.name);
  if (!accountColumns.includes('role')) db.exec("ALTER TABLE admins ADD COLUMN role TEXT NOT NULL DEFAULT 'admin'");
  return db;
}
