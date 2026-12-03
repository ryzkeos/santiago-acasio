// SQLite connection, tables, seeded admin, and every query.
// Spec: specs/M2-database.md
// better-sqlite3 is synchronous: no await anywhere in this file.
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const db = new Database(path.join(__dirname, 'parking.db'));
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('ADMIN','STAFF')),
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS tickets (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_no    TEXT UNIQUE,
  plate_no     TEXT NOT NULL,
  model        TEXT NOT NULL,
  vehicle_type TEXT NOT NULL,
  floor        INTEGER NOT NULL CHECK (floor BETWEEN 1 AND 3),
  slot         INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','RELEASED')),
  time_in      TEXT NOT NULL,
  time_out     TEXT,
  issued_by    INTEGER REFERENCES users(id),
  released_by  INTEGER REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS rates (
  vehicle_type TEXT PRIMARY KEY,
  first_hour   REAL NOT NULL,
  next_hour    REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  vehicle_type TEXT PRIMARY KEY,
  label        TEXT NOT NULL,
  prefix       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS capacity (
  floor        INTEGER NOT NULL,
  vehicle_type TEXT NOT NULL,
  slots        INTEGER NOT NULL,
  PRIMARY KEY (floor, vehicle_type)
);
`);

// Older databases limited tickets to 3 vehicle types. Rebuild the table once without that limit.
const ticketsSql = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'tickets'").get()?.sql ?? '';
if (/vehicle_type IN/.test(ticketsSql)) {
  const fresh = ticketsSql
    .replace(/ CHECK \(vehicle_type IN \([^)]*\)\)/, '')
    .replace(/CREATE TABLE (IF NOT EXISTS )?"?tickets"?/, 'CREATE TABLE tickets_new');
  db.exec(`BEGIN; ${fresh}; INSERT INTO tickets_new SELECT * FROM tickets; DROP TABLE tickets; ALTER TABLE tickets_new RENAME TO tickets; COMMIT;`);
}

// One-time start data: the three starting categories live in the database like any other,
// so the admin can delete them. The meta row stops them from coming back after a restart.
const STARTING = [
  ['MOTORCYCLE', 'Motorcycle', 'M', 4, 20],
  ['ELECTRIC', 'Electric', 'EV', 4, 30],
  ['CAR', 'Car', 'C', 6, 40],
]; // type, label, prefix, slots per floor, price per hour
if (!db.prepare("SELECT 1 FROM meta WHERE key = 'seed_v1'").get()) {
  db.transaction(() => {
    for (const [type, label, prefix, slots, price] of STARTING) {
      db.prepare('INSERT OR IGNORE INTO categories (vehicle_type, label, prefix) VALUES (?, ?, ?)').run(type, label, prefix);
      db.prepare('INSERT OR IGNORE INTO rates (vehicle_type, first_hour, next_hour) VALUES (?, ?, ?)').run(type, price, price);
      for (let f = 1; f <= 3; f++) db.prepare('INSERT OR IGNORE INTO capacity (floor, vehicle_type, slots) VALUES (?, ?, ?)').run(f, type, slots);
    }
    db.prepare("INSERT INTO meta (key, value) VALUES ('seed_v1', '1')").run();
  })();
}

// ---- Seed ----
const insertUser = db.prepare(
  'INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)'
);

// The admin login comes from ADMIN_USERNAME / ADMIN_PASSWORD in server/.env (defaults: admin@local.com / admin777).
// It is only used when the admin row is first created; after that the password lives in the database.
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin@local.com').trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin777';

if (!db.prepare("SELECT 1 FROM users WHERE role = 'ADMIN'").get()) {
  insertUser.run(ADMIN_USERNAME, bcrypt.hashSync(ADMIN_PASSWORD, 10), 'Administrator', 'ADMIN');
}
// The M2 test account `demo` / `demo123` is no longer seeded (removed in M8). Create staff from the admin page.

// ---- Ticket queries ----
const insertTicketRow = db.prepare(
  `INSERT INTO tickets (ticket_no, plate_no, model, vehicle_type, floor, slot, status, time_in, issued_by)
   VALUES (NULL, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`
);
const setTicketNo = db.prepare('UPDATE tickets SET ticket_no = ? WHERE id = ?');

// Row -> vehicle record, the shape stored in the lot arrays.
function toVehicle(row) {
  return {
    ticketNo: row.ticket_no,
    plateNo: row.plate_no,
    model: row.model,
    type: row.vehicle_type,
    floor: row.floor,
    slot: row.slot,
    timeIn: row.time_in,
  };
}

// INSERT with ticket_no NULL, then set it from the new id, in one transaction.
const insertTicketTx = db.transaction(({ plateNo, model, type, floor, slot, timeIn }, staffId) => {
  const { lastInsertRowid: id } = insertTicketRow.run(plateNo, model, type, floor, slot, timeIn, staffId);
  const ticketNo = 'T-' + String(id).padStart(4, '0');
  setTicketNo.run(ticketNo, id);
  return { ticketNo, plateNo, model, type, floor, slot, timeIn };
});

function insertTicket(input, staffId) {
  return insertTicketTx(input, staffId);
}

const closeTicketStmt = db.prepare(
  `UPDATE tickets SET status = 'RELEASED', time_out = ?, released_by = ?
   WHERE ticket_no = ? AND status = 'ACTIVE'`
);

function closeTicket(ticketNo, timeOut, staffId) {
  return closeTicketStmt.run(timeOut, staffId, ticketNo).changes;
}

const activeTicketsStmt = db.prepare("SELECT * FROM tickets WHERE status = 'ACTIVE' ORDER BY id");

function getActiveTickets() {
  return activeTicketsStmt.all().map(toVehicle);
}

// ---- Rates and capacity (admin settings) ----
const getRateRows = () => db.prepare('SELECT * FROM rates').all();
const saveRate = (type, first, next) =>
  db
    .prepare(
      `INSERT INTO rates (vehicle_type, first_hour, next_hour) VALUES (?, ?, ?)
       ON CONFLICT(vehicle_type) DO UPDATE SET first_hour = excluded.first_hour, next_hour = excluded.next_hour`
    )
    .run(type, first, next);
const getCapacityRows = () => db.prepare('SELECT * FROM capacity').all();
const saveCapacity = (floor, type, slots) =>
  db
    .prepare(
      `INSERT INTO capacity (floor, vehicle_type, slots) VALUES (?, ?, ?)
       ON CONFLICT(floor, vehicle_type) DO UPDATE SET slots = excluded.slots`
    )
    .run(floor, type, slots);

const getCategoryRows = () => db.prepare("SELECT * FROM categories ORDER BY CASE vehicle_type WHEN 'MOTORCYCLE' THEN 0 WHEN 'ELECTRIC' THEN 1 WHEN 'CAR' THEN 2 ELSE 3 END, rowid").all();
// A new category and its slots on every floor, in one transaction.
const insertCategory = db.transaction((type, label, prefix, floors, slots) => {
  db.prepare('INSERT INTO categories (vehicle_type, label, prefix) VALUES (?, ?, ?)').run(type, label, prefix);
  for (let f = 1; f <= floors; f++) saveCapacity(f, type, slots);
});

// Removes a category with its slots and its price.
const deleteCategoryRows = db.transaction((type) => {
  db.prepare('DELETE FROM categories WHERE vehicle_type = ?').run(type);
  db.prepare('DELETE FROM capacity WHERE vehicle_type = ?').run(type);
  db.prepare('DELETE FROM rates WHERE vehicle_type = ?').run(type);
});

// ---- User queries ----
// findUserByUsername / findUserById return the full row (incl. password_hash)
// because login and requireAuth need it. Never send that row to the client.
function findUserByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username);
}

function findUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

// Row -> safe staff object: no password_hash.
function toStaff(row) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  };
}

const STAFF_COLUMNS = 'id, username, full_name, role, is_active, created_at';

function listStaff() {
  return db
    .prepare(`SELECT ${STAFF_COLUMNS} FROM users WHERE role = 'STAFF' ORDER BY id`)
    .all()
    .map(toStaff);
}

function getStaff(id) {
  const row = db
    .prepare(`SELECT ${STAFF_COLUMNS} FROM users WHERE id = ? AND role = 'STAFF'`)
    .get(id);
  return row ? toStaff(row) : null;
}

// Throws a SQLite UNIQUE error if the username exists; the M7 route turns it into a 409.
function createStaff({ username, password, fullName }) {
  const { lastInsertRowid } = insertUser.run(
    username,
    bcrypt.hashSync(password, 10),
    fullName,
    'STAFF'
  );
  return getStaff(lastInsertRowid);
}

// Returns the updated staff, or null if the id is not a STAFF row.
function updateStaff(id, { fullName, password, isActive } = {}) {
  const sets = [];
  const values = [];
  if (fullName !== undefined) { sets.push('full_name = ?'); values.push(fullName); }
  if (password !== undefined) { sets.push('password_hash = ?'); values.push(bcrypt.hashSync(password, 10)); }
  if (isActive !== undefined) { sets.push('is_active = ?'); values.push(isActive ? 1 : 0); }

  if (sets.length > 0) {
    const info = db
      .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ? AND role = 'STAFF'`)
      .run(...values, id);
    if (info.changes === 0) return null;
  }
  return getStaff(id);
}

// Returns { deleted: true }, { deactivated: true }, or null if the id is not a STAFF row.
function deleteOrDeactivateStaff(id) {
  if (!getStaff(id)) return null;
  const hasTickets = db
    .prepare('SELECT 1 FROM tickets WHERE issued_by = ? OR released_by = ? LIMIT 1')
    .get(id, id);
  if (hasTickets) {
    db.prepare("UPDATE users SET is_active = 0 WHERE id = ? AND role = 'STAFF'").run(id);
    return { deactivated: true };
  }
  db.prepare("DELETE FROM users WHERE id = ? AND role = 'STAFF'").run(id);
  return { deleted: true };
}

module.exports = {
  db,
  insertTicket,
  closeTicket,
  getActiveTickets,
  getRateRows,
  saveRate,
  getCapacityRows,
  saveCapacity,
  getCategoryRows,
  insertCategory,
  deleteCategoryRows,
  findUserByUsername,
  findUserById,
  listStaff,
  createStaff,
  updateStaff,
  deleteOrDeactivateStaff,
};
