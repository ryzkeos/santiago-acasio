CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(username) BETWEEN 3 AND 30),
  password_hash TEXT NOT NULL,                   -- scrypt$<salt hex>$<hash hex>
  name          TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  contact       TEXT NOT NULL CHECK (length(contact) BETWEEN 7 AND 20),
  business_name TEXT CHECK (business_name IS NULL OR length(business_name) BETWEEN 1 AND 80),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,                   -- sha256 of the cookie token
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL                    -- epoch milliseconds
);

CREATE TABLE IF NOT EXISTS sellers (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  contact       TEXT NOT NULL CHECK (length(contact) BETWEEN 7 AND 20),
  address       TEXT NOT NULL CHECK (length(address) BETWEEN 1 AND 80),
  business_name TEXT NOT NULL CHECK (length(business_name) BETWEEN 1 AND 80),
  business_key  TEXT NOT NULL UNIQUE,            -- normalized business name (duplicate check)
  x             INTEGER NOT NULL,                -- map units (100 = 1 km); any position on the map
  y             INTEGER NOT NULL,
  auto_connect  INTEGER NOT NULL DEFAULT 1 CHECK (auto_connect IN (0, 1)),
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  owner_user_id INTEGER REFERENCES users(id)     -- NULL for seeded shops; unique index added in applySchema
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
  x             INTEGER NOT NULL,                -- map units (100 = 1 km); any position on the map
  y             INTEGER NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  user_id       INTEGER REFERENCES users(id)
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

CREATE TABLE IF NOT EXISTS shops (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  street     TEXT CHECK (street IS NULL OR length(street) <= 80),
  brand      TEXT CHECK (brand IS NULL OR length(brand) <= 80),
  lat        REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon        REAL NOT NULL CHECK (lon BETWEEN -180 AND 180),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS shop_comics (
  shop_id   INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  title     TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  title_key TEXT NOT NULL,
  UNIQUE (shop_id, title_key)
);

CREATE TABLE IF NOT EXISTS navigations (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shop_id    INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  km         REAL NOT NULL CHECK (km > 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, shop_id)
);
