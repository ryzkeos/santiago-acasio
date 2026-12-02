// Express app: routes, startup, error handler.
// Spec: specs/M1-project-scaffold.md, M4, M5, M7
const express = require('express');
const cors = require('cors');
const { login, requireAuth, requireRole } = require('./auth');
const { listStaff, createStaff, updateStaff, deleteOrDeactivateStaff } = require('./db');
const { err, getMap, viewAvailability, issueTicket, releaseSlot, addSlots, removeSlots, addCategory, removeCategory, getCategories, normalizeTicketNo } = require('./parkingLot');
const { RATES, setRates } = require('./rates');

const PORT = Number(process.env.PORT) || 3001;
const app = express();

app.use(cors());
app.use(express.json());

// M1 · health check
app.get('/api/health', (req, res) => res.json({ ok: true }));

require('./db'); // M2 · creates the tables and seeds the admin on startup
require('./parkingLot').loadFromDb(); // M3 · rebuild the arrays from ACTIVE tickets

// M4 · login. Convert the input here, then call auth.js.
app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');
  res.json(login(username, password));
});

// M5 · parking routes. Convert the input here (everything arrives as strings), then call parkingLot.js.
// str() turns any value, even a missing one or an object, into a trimmed string, so nothing can crash a route.
const str = (v) => String(v ?? '').trim();
const staffOnly = [requireAuth]; // staff and admin can both park and release

app.get('/api/parking/map', requireAuth, (req, res) => {
  res.json(getMap());
});

app.get('/api/parking/availability', staffOnly, (req, res) => {
  const floor = Number(str(req.query.floor));
  const type = str(req.query.type).toUpperCase();
  res.json(viewAvailability(floor, type));
});

app.post('/api/parking/issue', staffOnly, (req, res) => {
  const b = req.body ?? {};
  const record = issueTicket(
    {
      plateNo: str(b.plateNo).toUpperCase(),
      model: str(b.model),
      type: str(b.type).toUpperCase(),
      floor: Number(str(b.floor)),
      slot: Number(str(b.slot)),
    },
    req.user.id
  );
  res.status(201).json(record);
});

app.post('/api/parking/release', staffOnly, (req, res) => {
  const ticketNo = normalizeTicketNo(req.body?.ticketNo);
  if (!ticketNo) throw err('Enter a ticket number.', 400);
  res.json(releaseSlot(ticketNo, req.user.id, req.user.fullName));
});

// M7 · admin staff routes. db.js only ever touches rows with role = 'STAFF', so the admin account
// can never be listed, edited, deactivated, or deleted from here.
const adminOnly = [requireAuth, requireRole('ADMIN')];
const BAD_STAFF = 'Username, full name, and a password of at least 6 characters are required.';
const NO_STAFF = 'Staff account not found.';

// A password is kept exactly as typed (not trimmed). It must be a string of at least 6 characters.
const goodPassword = (p) => typeof p === 'string' && p.length >= 6;

app.get('/api/admin/staff', adminOnly, (req, res) => {
  res.json(listStaff());
});

app.post('/api/admin/staff', adminOnly, (req, res) => {
  const b = req.body ?? {};
  const username = str(b.username);
  const fullName = str(b.fullName);
  if (!username || !fullName || !goodPassword(b.password)) throw err(BAD_STAFF, 400);
  try {
    res.status(201).json(createStaff({ username, password: b.password, fullName }));
  } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') throw err('Username already exists.', 409);
    throw e;
  }
});

app.put('/api/admin/staff/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const changes = {};
  if (b.fullName !== undefined) {
    changes.fullName = str(b.fullName);
    if (!changes.fullName) throw err(BAD_STAFF, 400);
  }
  if (b.password !== undefined) {
    if (!goodPassword(b.password)) throw err(BAD_STAFF, 400);
    changes.password = b.password;
  }
  if (b.isActive !== undefined) {
    if (typeof b.isActive !== 'boolean') throw err(BAD_STAFF, 400);
    changes.isActive = b.isActive;
  }
  const staff = Number.isInteger(id) ? updateStaff(id, changes) : null;
  if (!staff) throw err(NO_STAFF, 404);
  res.json(staff);
});

app.delete('/api/admin/staff/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const result = Number.isInteger(id) ? deleteOrDeactivateStaff(id) : null;
  if (!result) throw err(NO_STAFF, 404);
  if (result.deleted) return res.status(204).end();
  res.json({ deactivated: true }); // has ticket history, so the row is kept
});

// Prices and slots. Everyone signed in can read the rates; only the admin changes them.
app.get('/api/rates', requireAuth, (req, res) => res.json(RATES));

// body: { rates: { CAR: { first: 40, next: 30 }, ... } }; first = first hour, next = each hour after
app.put('/api/admin/rates', adminOnly, (req, res) => {
  res.json(setRates(req.body?.rates));
});

// body: { floor, type, count }
app.post('/api/admin/slots', adminOnly, (req, res) => {
  const b = req.body ?? {};
  res.status(201).json(addSlots(Number(str(b.floor)), str(b.type).toUpperCase(), Number(str(b.count))));
});

app.post('/api/admin/slots/remove', adminOnly, (req, res) => {
  const b = req.body ?? {};
  res.json(removeSlots(Number(str(b.floor)), str(b.type).toUpperCase(), Number(str(b.count))));
});

// Vehicle categories. Everyone signed in can read them; only the admin adds one.
app.get('/api/categories', requireAuth, (req, res) => res.json(getCategories()));

// body: { label, first, next, slots }  (slots = slots on each floor)
app.post('/api/admin/categories', adminOnly, (req, res) => {
  const b = req.body ?? {};
  res.status(201).json(addCategory({ label: b.label, first: b.first, next: b.next, slots: Number(str(b.slots)) }));
});

app.delete('/api/admin/categories/:type', adminOnly, (req, res) => {
  res.json(removeCategory(str(req.params.type).toUpperCase()));
});

// Error handler, keep it LAST. Added in M4 because login needs JSON errors; M5 reuses it.
// The parameter is named `e` so it does not shadow the err() helper imported above.
app.use((e, req, res, next) => {
  const status = e.status || 500;
  res.status(status).json({ error: status === 500 ? 'Could not save. Nothing was changed; please try again.' : e.message });
});

app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
