// Small display helpers shared by the dashboard components.
import { api } from './api.js';

// The vehicle categories, in display order. Starts with the built-in three; loadCategories() replaces it
// with the server's list (the admin can add more).
export const SECTIONS = [
  { type: 'MOTORCYCLE', label: 'Motorcycle', prefix: 'M' },
  { type: 'ELECTRIC', label: 'Electric', prefix: 'EV' },
  { type: 'CAR', label: 'Car', prefix: 'C' },
];

export async function loadCategories() {
  const list = await api('/categories');
  SECTIONS.splice(0, SECTIONS.length, ...list);
}

// Short slot code shown on tiles: M1, EV2, C3, T1.
export function slotCode(type, slot) {
  const prefix = SECTIONS.find((s) => s.type === type)?.prefix;
  return prefix ? `${prefix}${slot}` : '';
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
