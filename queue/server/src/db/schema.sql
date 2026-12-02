CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','clerk')),
  active        INTEGER NOT NULL DEFAULT 1,
  avatar        TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id           INTEGER PRIMARY KEY,
  title        TEXT NOT NULL,
  issue_number TEXT NOT NULL,             -- text: "1", "300", "Annual 2"
  publisher    TEXT NOT NULL,
  condition    TEXT NOT NULL,             -- e.g. "NM 9.4", "CGC 9.8", "VF"
  price_cents  INTEGER NOT NULL CHECK (price_cents >= 0),
  stock        INTEGER NOT NULL CHECK (stock >= 0),
  cover_url    TEXT,                      -- optional; UI falls back to placeholder
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id             INTEGER PRIMARY KEY,
  order_no       TEXT NOT NULL UNIQUE,    -- "ORD-0001"
  customer_name  TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  status         TEXT NOT NULL CHECK (status IN ('ON_PROCESS','READY','CLAIMED')),
  total_cents    INTEGER NOT NULL,
  created_by     INTEGER NOT NULL REFERENCES users(id),
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f','now')),
  processed_by   INTEGER REFERENCES users(id),
  processed_at   TEXT,
  claimed_by     INTEGER REFERENCES users(id),
  claimed_at     TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
  id               INTEGER PRIMARY KEY,
  order_id         INTEGER NOT NULL REFERENCES orders(id),
  product_id       INTEGER NOT NULL REFERENCES products(id),
  quantity         INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL,      -- price snapshot at order time
  title_snapshot   TEXT NOT NULL          -- "Title #issue" at order time
);

CREATE TABLE IF NOT EXISTS sales (
  id          INTEGER PRIMARY KEY,
  order_id    INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  total_cents INTEGER NOT NULL,
  clerk_id    INTEGER NOT NULL REFERENCES users(id),
  sold_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f','now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
