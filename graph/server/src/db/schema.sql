CREATE TABLE IF NOT EXISTS sellers (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  contact       TEXT NOT NULL CHECK (length(contact) BETWEEN 7 AND 20),
  address       TEXT NOT NULL CHECK (length(address) BETWEEN 1 AND 80),
  business_name TEXT NOT NULL CHECK (length(business_name) BETWEEN 1 AND 80),
  business_key  TEXT NOT NULL UNIQUE,            -- normalized business name (duplicate check)
  x             INTEGER NOT NULL CHECK (x BETWEEN 0 AND 1000),
  y             INTEGER NOT NULL CHECK (y BETWEEN 0 AND 600),
  auto_connect  INTEGER NOT NULL DEFAULT 1 CHECK (auto_connect IN (0, 1)),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS listings (
  id        INTEGER PRIMARY KEY,
  seller_id INTEGER NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  title     TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  title_key TEXT NOT NULL,                       -- normalizeTitle(title)
  price     REAL NOT NULL CHECK (price > 0 AND price <= 100000),
  UNIQUE (seller_id, title_key)
);
CREATE INDEX IF NOT EXISTS idx_listings_title_key ON listings(title_key);

CREATE TABLE IF NOT EXISTS edges (
  id   INTEGER PRIMARY KEY,
  a_id INTEGER NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  b_id INTEGER NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  km   REAL NOT NULL CHECK (km > 0),
  CHECK (a_id < b_id),                           -- canonical order: no self-loops, no reversed duplicates
  UNIQUE (a_id, b_id)
);

CREATE TABLE IF NOT EXISTS buyers (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  contact       TEXT NOT NULL CHECK (length(contact) BETWEEN 7 AND 20),
  business_name TEXT,
  looking_for_1 TEXT NOT NULL CHECK (length(looking_for_1) BETWEEN 1 AND 80),
  looking_for_2 TEXT,
  x             INTEGER NOT NULL CHECK (x BETWEEN 0 AND 1000),
  y             INTEGER NOT NULL CHECK (y BETWEEN 0 AND 600),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS saved_results (
  id             INTEGER PRIMARY KEY,
  buyer_id       INTEGER NOT NULL REFERENCES buyers(id),
  seller_id      INTEGER NOT NULL REFERENCES sellers(id),
  matched_titles TEXT NOT NULL,                  -- JSON array of stored titles
  distance_km    REAL NOT NULL CHECK (distance_km > 0),
  path           TEXT NOT NULL,                  -- JSON array of vertex ids, e.g. ["YOU","S1","S5"]
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
