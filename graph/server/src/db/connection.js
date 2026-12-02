import fs from 'node:fs';
import Database from 'better-sqlite3';
import { DB_PATH } from '../config.js';

const schemaSql = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

/**
 * Creates any missing tables. Non-destructive (CREATE TABLE IF NOT EXISTS).
 * @param {import('better-sqlite3').Database} db
 */
export function applySchema(db) {
  db.exec(schemaSql);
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
