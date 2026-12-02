-- CBIS schema (SPEC §4), SQLite. The stacks live in memory; these tables save them.
-- stack_position: 1 = bottom of the stack, highest = top.
-- Run automatically on server start (CREATE TABLE IF NOT EXISTS).

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS genres (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE CHECK (length(name) <= 50),
  stack_position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE CHECK (length(name) <= 50),
  stack_position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS comics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK (length(title) <= 150),
  author TEXT NOT NULL CHECK (length(author) <= 100),
  publisher TEXT NOT NULL CHECK (length(publisher) <= 100),
  genre_id INTEGER NOT NULL REFERENCES genres(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  release_year INTEGER NOT NULL,
  description TEXT,
  story TEXT, -- the full story summary shown on its own page
  characters TEXT, -- JSON array of { name, role } for the flow's Characters page
  cover_image TEXT, -- '/uploads/<file>' (JPG/PNG); NULL = pastel block
  stack_position INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE CHECK (length(username) <= 50),
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'user')), -- accounts: admin manages, user reads
  stack_position INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
