// The array data structure and the 3 algorithms.
// Spec: specs/M3-array-engine.md
const FLOORS = 3;
const TYPES = ['MOTORCYCLE', 'ELECTRIC', 'CAR'];
const CAPACITY = { MOTORCYCLE: 4, ELECTRIC: 4, CAR: 6 };

// lot[floorIndex][type] = fixed-size array, null = empty slot
const lot = Array.from({ length: FLOORS }, () => ({
  MOTORCYCLE: new Array(CAPACITY.MOTORCYCLE).fill(null),
  ELECTRIC: new Array(CAPACITY.ELECTRIC).fill(null),
  CAR: new Array(CAPACITY.CAR).fill(null),
}));

const { insertTicket, closeTicket, getActiveTickets, getCapacityRows, saveCapacity } = require('./db');
const { RATES, computeFee } = require('./rates');

// ---- Helpers ----
// Error with an HTTP status; the Express error handler turns it into { error: message }.
function err(message, status) {
  const e = new Error(message);
  e.status = status;
  return e;
}

// 1 → '1st', 2 → '2nd', 3 → '3rd'
function ordinal(n) {
  return ['1st', '2nd', '3rd'][n - 1] || `${n}th`;
}

// { floor: 1, type: 'CAR', slot: 3 } → '1st Floor > CAR > Slot 3'
function spaceLabel(r) {
  return `${ordinal(r.floor)} Floor > ${r.type} > Slot ${r.slot}`;
}

// '7', 'T-7', 't-0007' → 'T-0007'. Anything else is only trimmed and uppercased.
function normalizeTicketNo(v) {
  const s = String(v ?? '').trim().toUpperCase();
  const m = /^(?:T-?)?(\d+)$/.exec(s);
  return m ? 'T-' + m[1].padStart(4, '0') : s;
}

// ---- Algorithms ----
// Shared by availability and issue: validates floor + type, returns that section's array.
function getSection(floor, type) {
  if (!Number.isInteger(floor) || floor < 1 || floor > FLOORS)
    throw err('Select a valid floor (1st–3rd).', 400);
  if (!TYPES.includes(type)) throw err('Select a vehicle type.', 400);
  return lot[floor - 1][type];
}

// 1. View Availability: linear search over one section, O(n).
function viewAvailability(floor, type) {
  const section = getSection(floor, type);
  const free = [];
  for (let i = 0; i < section.length; i++) {
    if (section[i] === null) free.push(i + 1);
  }
  return { free, total: section.length }; // free = [] means the section is full
}

// Linear search over all 42 slots by plate. Returns the record or null; clears nothing.
function findByPlate(plateNo) {
  for (let f = 0; f < lot.length; f++) {
    for (const type of TYPES) {
      const section = lot[f][type];
      for (let i = 0; i < section.length; i++) {
        if (section[i] && section[i].plateNo === plateNo) return section[i];
      }
    }
  }
  return null;
}

// 2. Issue Ticket: validate, linear "is it full" check, then direct index access.
function issueTicket({ plateNo, model, type, floor, slot }, staffId) {
  // Validate before touching any array (prevents undefined lookups and crashes)
  if (!plateNo || !model) throw err('Plate No. and Model are required.', 400);
  const section = getSection(floor, type);
  if (!Number.isInteger(slot) || slot < 1 || slot > section.length)
    throw err(`Slot ${slot} does not exist in the ${type} section (1–${section.length}).`, 400);

  // Section full? (linear search)
  if (!section.includes(null)) throw err(`No free ${type} slot on ${ordinal(floor)} Floor.`, 409);

  // Direct index access: check the chosen slot
  const i = slot - 1;
  if (section[i] !== null) throw err(`Slot ${slot} is already occupied.`, 409);
  const parked = findByPlate(plateNo);
  if (parked) throw err(`${plateNo} is already parked at ${spaceLabel(parked)}.`, 409);

  // Save to SQLite FIRST (its row id becomes the ticket number), then write the array
  const record = insertTicket(
    { plateNo, model, type, floor, slot, timeIn: new Date().toISOString() },
    staffId
  );
  section[i] = record;
  return record;
}

// 3. Release Slot: linear search over all slots for the ticket, then clear that index.
function releaseSlot(ticketNo, staffId, staffName = null) {
  for (let f = 0; f < lot.length; f++) {
    for (const type of TYPES) {
      const section = lot[f][type];
      for (let i = 0; i < section.length; i++) {
        if (section[i] && section[i].ticketNo === ticketNo) {
          const record = section[i];
          const timeOut = new Date().toISOString();
          closeTicket(ticketNo, timeOut, staffId); // SQLite FIRST
          section[i] = null; // then clear the array position
          // The receipt: the ticket plus time out, the fee, and who released it.
          return { ...record, timeOut, ...computeFee(record.type, record.timeIn, timeOut), releasedBy: staffName };
        }
      }
    }
  }
  throw err(`Ticket ${ticketNo} not found.`, 404);
}

// 4. Add Slots (admin): grow one section. SQLite first, then the array.
const MAX_SLOTS = 24;
function addSlots(floor, type, count) {
  const section = getSection(floor, type);
  if (!Number.isInteger(count) || count < 1) throw err('Enter how many slots to add.', 400);
  if (section.length + count > MAX_SLOTS) throw err(`A section holds at most ${MAX_SLOTS} slots.`, 400);
  saveCapacity(floor, type, section.length + count);
  for (let i = 0; i < count; i++) section.push(null);
  return { floor, type, total: section.length };
}

// ---- Startup + map ----
// Rebuild the arrays: first the slots the admin added, then every ACTIVE ticket in SQLite.
function loadFromDb() {
  for (const c of getCapacityRows()) {
    const section = lot[c.floor - 1]?.[c.vehicle_type];
    while (section && section.length < c.slots) section.push(null);
  }
  const active = getActiveTickets();
  for (let k = 0; k < active.length; k++) {
    const r = active[k];
    lot[r.floor - 1][r.type][r.slot - 1] = r;
  }
}

// [{ floor: 1, MOTORCYCLE: [...], ELECTRIC: [...], CAR: [...] }, ...]
// Each parked vehicle also carries its hourly rate so the client can show the running fee.
function getMap() {
  const withRate = (v) => (v ? { ...v, rate: RATES[v.type].first, nextRate: RATES[v.type].next } : null);
  return lot.map((f, i) => ({
    floor: i + 1,
    MOTORCYCLE: f.MOTORCYCLE.map(withRate),
    ELECTRIC: f.ELECTRIC.map(withRate),
    CAR: f.CAR.map(withRate),
  }));
}

module.exports = {
  FLOORS,
  TYPES,
  CAPACITY,
  lot,
  err,
  ordinal,
  spaceLabel,
  normalizeTicketNo,
  getSection,
  viewAvailability,
  findByPlate,
  issueTicket,
  releaseSlot,
  addSlots,
  MAX_SLOTS,
  loadFromDb,
  getMap,
};
