// Small display helpers shared by the dashboard components.

// The three sections on every floor, in display order.
export const SECTIONS = [
  { type: 'MOTORCYCLE', label: 'Motorcycle' },
  { type: 'ELECTRIC', label: 'Electric' },
  { type: 'CAR', label: 'Car' },
];

// Short slot code shown on tiles: M1, EV2, C3.
const CODE_PREFIX = { MOTORCYCLE: 'M', ELECTRIC: 'EV', CAR: 'C' };
export function slotCode(type, slot) {
  return CODE_PREFIX[type] ? `${CODE_PREFIX[type]}${slot}` : '';
}

export function typeLabel(type) {
  return SECTIONS.find((s) => s.type === type)?.label ?? type;
}

// 1 → '1st', 2 → '2nd', 3 → '3rd'
export function ordinal(n) {
  return ['1st', '2nd', '3rd'][n - 1] || `${n}th`;
}

// { floor: 1, type: 'CAR', slot: 3 } → '1st Floor > CAR > Slot 3' (same text as the server's messages)
export function spaceLabel(r) {
  return `${ordinal(r.floor)} Floor > ${r.type} > Slot ${r.slot}`;
}
