// Quick test for the array engine. Run: npm run test:lot
// Spec: specs/M3-array-engine.md (checkpoint)
// Tip: delete parking.db first so the lot starts empty.
const lot = require('./parkingLot');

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
