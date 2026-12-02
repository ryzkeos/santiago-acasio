// The array data structure and the 3 algorithms.
// Spec: specs/M3-array-engine.md
const FLOORS = 3;
const TYPES = ['MOTORCYCLE', 'ELECTRIC', 'CAR']; // the admin can add more (see addCategory)
const CATEGORIES = {
  MOTORCYCLE: { label: 'Motorcycle', prefix: 'M' },
  ELECTRIC: { label: 'Electric', prefix: 'EV' },
  CAR: { label: 'Car', prefix: 'C' },
};
const BUILT_IN = [...TYPES]; // these three cannot be deleted
const CAPACITY = { MOTORCYCLE: 4, ELECTRIC: 4, CAR: 6 }; // starting slots per floor

// lot[floorIndex][type] = array, null = empty slot
const lot = Array.from({ length: FLOORS }, () =>
  Object.fromEntries(TYPES.map((t) => [t, new Array(CAPACITY[t]).fill(null)]))
);

const { insertTicket, closeTicket, getActiveTickets, getCapacityRows, saveCapacity, getCategoryRows, insertCategory, deleteCategoryRows } = require('./db');
const { RATES, cleanRate, addRate, dropRate, computeFee } = require('./rates');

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

// 5. Remove Slots (admin): shrink one section from the end. The removed slots must be empty.
function removeSlots(floor, type, count) {
  const section = getSection(floor, type);
  if (!Number.isInteger(count) || count < 1) throw err('Enter how many slots to remove.', 400);
  if (count >= section.length) throw err('A section needs at least 1 slot.', 400);
  const keep = section.length - count;
  if (section.slice(keep).some((v) => v !== null))
    throw err(`Slots ${keep + 1}-${section.length} must be empty. Release them first.`, 409);
  saveCapacity(floor, type, keep);
  section.length = keep;
  return { floor, type, total: section.length };
}

// Makes a category known to the lot (empty sections on every floor).
function registerCategory(type, label, prefix) {
  if (CATEGORIES[type]) return;
  CATEGORIES[type] = { label, prefix };
  TYPES.push(type);
  for (const floor of lot) floor[type] = [];
}

// 6. Add Category (admin): a new vehicle type with its own price and slots on every floor.
function addCategory({ label, first, next, slots }) {
  label = String(label ?? '').trim();
  if (label.length < 2 || label.length > 20) throw err('Category name must be 2-20 characters.', 400);
  const type = label.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!type) throw err('Category name needs letters or numbers.', 400);
  if (CATEGORIES[type]) throw err(`${CATEGORIES[type].label} already exists.`, 409);
  if (!Number.isInteger(slots) || slots < 1 || slots > MAX_SLOTS) throw err(`Slots per floor must be 1-${MAX_SLOTS}.`, 400);
  const rate = cleanRate({ first, next });

  // shortest unused prefix: Truck -> T, Cargo Van -> CA
  const taken = new Set(Object.values(CATEGORIES).map((c) => c.prefix));
  const letters = type.replace(/[^A-Z0-9]/g, '');
  const prefix = [...letters].map((_, i) => letters.slice(0, i + 1)).find((p) => !taken.has(p)) ?? letters;

  insertCategory(type, label, prefix, FLOORS, slots); // SQLite first
  registerCategory(type, label, prefix);
  for (const floor of lot) floor[type] = new Array(slots).fill(null);
  addRate(type, rate);
  return { type, label, prefix };
}

// 7. Delete Category (admin): only a custom category with no parked vehicles.
function removeCategory(type) {
  if (!CATEGORIES[type]) throw err('Category not found.', 404);
  if (BUILT_IN.includes(type)) throw err('Built-in categories cannot be deleted.', 400);
  const parked = lot.reduce((n, f) => n + f[type].filter((v) => v !== null).length, 0);
  if (parked > 0) throw err(`${parked} vehicle(s) still parked in ${CATEGORIES[type].label}. Release them first.`, 409);
  deleteCategoryRows(type); // SQLite first
  const { label } = CATEGORIES[type];
  for (const f of lot) delete f[type];
  TYPES.splice(TYPES.indexOf(type), 1);
  delete CATEGORIES[type];
  dropRate(type);
  return { type, label };
}

function getCategories() {
  return TYPES.map((type) => ({ type, ...CATEGORIES[type], builtin: BUILT_IN.includes(type) }));
}

// ---- Startup + map ----
// Rebuild the arrays: first the slots the admin added, then every ACTIVE ticket in SQLite.
function loadFromDb() {
  for (const c of getCategoryRows()) registerCategory(c.vehicle_type, c.label, c.prefix);
  for (const c of getCapacityRows()) {
    const section = lot[c.floor - 1]?.[c.vehicle_type];
    if (!section) continue;
    while (section.length < c.slots) section.push(null);
    section.length = c.slots; // the saved size wins, so removed slots stay removed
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
    ...Object.fromEntries(TYPES.map((t) => [t, f[t].map(withRate)])),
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
  removeSlots,
  addCategory,
  removeCategory,
  getCategories,
  CATEGORIES,
  MAX_SLOTS,
  loadFromDb,
  getMap,
};
