// Quick test for the array engine. Run: npm run test:lot
// Spec: specs/M3-array-engine.md (checkpoint)
// Tip: delete parking.db first so the lot starts empty.
const lot = require('./parkingLot');
lot.loadFromDb();

function expect(label, fn, status) {
  try {
    const out = fn();
    console.log(status ? `FAIL ${label}: expected ${status}` : `ok   ${label}`, out ?? '');
  } catch (e) {
    console.log(status !== undefined && e.status === status ?`ok   ${label} → ${e.status} ${e.message}` : `FAIL ${label} → ${e.status} ${e.message}`);
  }
}

const car = { plateNo: 'XYZ 7788', model: 'Toyota Vios', type: 'CAR', floor: 1, slot: 3 };
let t;
expect('availability 1F CAR = 1..6', () => lot.viewAvailability(1, 'CAR'));
expect('issue Car 1F slot 3',        () => (t = lot.issueTicket(car, 1)));
expect('issue slot 3 again → 409',   () => lot.issueTicket({ ...car, plateNo: 'ABC 1234' }, 1), 409);
expect('Car slot 7 → 400',           () => lot.issueTicket({ ...car, plateNo: 'NEW 1', slot: 7 }, 1), 400);
expect('slot 2.5 → 400',             () => lot.issueTicket({ ...car, plateNo: 'NEW 2', slot: 2.5 }, 1), 400);
expect('floor 4 → 400',              () => lot.viewAvailability(4, 'CAR'), 400);
expect('release it',                 () => lot.releaseSlot(t.ticketNo, 1));
expect('release again → 404',        () => lot.releaseSlot(t.ticketNo, 1), 404);

// Extra cases from the acceptance checklist
expect('Motorcycle slot 5 → 400',    () => lot.issueTicket({ ...car, plateNo: 'MC 1', type: 'MOTORCYCLE', slot: 5 }, 1), 400);
expect('unknown type → 400',         () => lot.viewAvailability(1, 'TRUCK'), 400);
expect('blank plate → 400',          () => lot.issueTicket({ ...car, plateNo: '' }, 1), 400);

// Same plate cannot park twice
expect('issue plate P 1',            () => lot.issueTicket({ ...car, plateNo: 'P 1', slot: 1 }, 1));
expect('same plate again → 409',     () => lot.issueTicket({ ...car, plateNo: 'P 1', slot: 2 }, 1), 409);

// Fill the rest of 1F CAR (slot 1 is taken by P 1), then the section is full
for (let s = 2; s <= 6; s++) lot.issueTicket({ ...car, plateNo: `FILL ${s}`, slot: s }, 1);
expect('1F CAR full: availability',  () => {
  const a = lot.viewAvailability(1, 'CAR');
  if (a.free.length !== 0) throw new Error('expected no free slots');
  return a;
});
expect('1F CAR full: issue → 409',   () => lot.issueTicket({ ...car, plateNo: 'LATE 1', slot: 1 }, 1), 409);
expect('2F CAR still free',          () => lot.viewAvailability(2, 'CAR'));

// Helpers
expect('normalizeTicketNo',          () => {
  const got = ['7', 'T-7', 't-0007', ' t-12 '].map(lot.normalizeTicketNo);
  if (got.join() !== 'T-0007,T-0007,T-0007,T-0012') throw new Error(got.join());
  return got;
});
expect('spaceLabel',                 () => {
  const got = lot.spaceLabel({ floor: 1, type: 'CAR', slot: 3 });
  if (got !== '1st Floor > CAR > Slot 3') throw new Error(got);
  return got;
});

// Fees: every started hour counts, minimum 1 hour
const { computeFee } = require('./rates');
const at = (min) => new Date(Date.UTC(2026, 0, 1, 0, min)).toISOString();
const t0 = at(0);
expect('fee 0 min car = 1h = 40',       () => { const f = computeFee('CAR', t0, at(0));        if (f.amount !== 40) throw new Error(JSON.stringify(f)); });
expect('fee 60 min car = 1h = 40',      () => { const f = computeFee('CAR', t0, at(60));       if (f.amount !== 40) throw new Error(JSON.stringify(f)); });
expect('fee 70 min car = 2h = 80',      () => { const f = computeFee('CAR', t0, at(70));       if (f.amount !== 80) throw new Error(JSON.stringify(f)); });
expect('fee 130 min motorcycle = 3h = 60', () => { const f = computeFee('MOTORCYCLE', t0, at(130)); if (f.amount !== 60) throw new Error(JSON.stringify(f)); });
expect('fee 61 min electric = 2h = 60', () => { const f = computeFee('ELECTRIC', t0, at(61));   if (f.amount !== 60) throw new Error(JSON.stringify(f)); });
expect('release returns the receipt',   () => { const v = lot.issueTicket({ ...car, plateNo: 'RCP 1', floor: 3, slot: 1 }, 1); const r = lot.releaseSlot(v.ticketNo, 1, 'Juan'); if (r.amount !== 40 || r.releasedBy !== 'Juan') throw new Error(JSON.stringify(r)); return r.amount; });

// Admin settings
const { setRates } = require('./rates');
expect('add 2 slots to 3F Motorcycle', () => lot.addSlots(3, 'MOTORCYCLE', 2));
expect('issue the new slot 6',          () => lot.issueTicket({ ...car, plateNo: 'NEW 6', type: 'MOTORCYCLE', floor: 3, slot: 6 }, 1));
expect('add 0 slots → 400',             () => lot.addSlots(1, 'CAR', 0), 400);
expect('add past the cap → 400',        () => lot.addSlots(1, 'CAR', 99), 400);
expect('rates 40 / 30, 3 hours = 100',  () => { setRates({ CAR: { first: 40, next: 30 } }); const f = computeFee('CAR', '2026-01-01T00:00:00Z', '2026-01-01T02:10:00Z'); return f.amount === 100 ? 'ok' : `got ${f.amount}`; });
expect('rate 0 → 400',                  () => setRates({ CAR: { first: 0, next: 5 } }), 400);
expect('add category Truck',            () => lot.addCategory({ label: 'Truck', first: 80, next: 60, slots: 3 }));
expect('park a Truck on 2F slot 3',      () => lot.issueTicket({ ...car, plateNo: 'TRK 1', type: 'TRUCK', floor: 2, slot: 3 }, 1));
expect('Truck slot 4 → 400',             () => lot.issueTicket({ ...car, plateNo: 'TRK 2', type: 'TRUCK', floor: 2, slot: 4 }, 1), 400);
expect('same category again → 409',      () => lot.addCategory({ label: 'truck', first: 1, next: 1, slots: 1 }), 409);
expect('remove 1 slot from 1F Electric', () => lot.removeSlots(1, 'ELECTRIC', 1));
expect('remove occupied slot → 409',     () => lot.removeSlots(2, 'TRUCK', 1), 409);
expect('remove all slots → 400',         () => lot.removeSlots(1, 'CAR', 99), 400);
expect('delete Truck with a truck parked → 409', () => lot.removeCategory('TRUCK'), 409);
expect('delete unknown category → 404',  () => lot.removeCategory('NOPE'), 404);
expect('release the truck',              () => lot.releaseSlot('T-0010', 1));
expect('delete Truck',                   () => lot.removeCategory('TRUCK'));
expect('Truck is gone → 400',            () => lot.viewAvailability(1, 'TRUCK'), 400);
expect('delete Car with cars parked → 409', () => lot.removeCategory('CAR'), 409);
expect('delete Electric (starting type)', () => lot.removeCategory('ELECTRIC'));
