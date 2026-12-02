// Parking rates (pesos) and the fee rule. The admin changes them from the Pricing page; they live in SQLite.
const { getRateRows, saveRate } = require('./db');

// first = the first hour, next = every hour after it. These are only the starting values.
const RATES = {
  MOTORCYCLE: { first: 20, next: 20 },
  ELECTRIC: { first: 30, next: 30 },
  CAR: { first: 40, next: 40 },
};
for (const row of getRateRows()) RATES[row.vehicle_type] = { first: row.first_hour, next: row.next_hour };

function bad(message) {
  const e = new Error(message);
  e.status = 400;
  return e;
}

// Rounds to centavos and checks the range. Returns { first, next } or throws a 400.
function cleanRate(r) {
  const first = Math.round(Number(r?.first) * 100) / 100;
  const next = Math.round(Number(r?.next) * 100) / 100;
  if (![first, next].every((n) => Number.isFinite(n) && n > 0 && n <= 100000)) throw bad('Prices must be numbers above 0.');
  return { first, next };
}

// Validates every given type first, then saves. Returns the new RATES.
function setRates(input) {
  const clean = {};
  for (const type of Object.keys(RATES)) {
    if (input?.[type] !== undefined) clean[type] = cleanRate(input[type]);
  }
  if (Object.keys(clean).length === 0) throw bad('No prices given.');
  for (const [type, r] of Object.entries(clean)) addRate(type, r);
  return RATES;
}

// Saves the price of one type (new or existing). `r` must already be clean.
function addRate(type, r) {
  saveRate(type, r.first, r.next);
  RATES[type] = r;
}

function dropRate(type) {
  delete RATES[type];
}

// Every hour or part of an hour counts as a full hour, minimum 1 hour.
// Amount = first hour + (hours - 1) x next-hour price. 2h 10m on a 40 / 30 car -> 3 hours -> 100.
function computeFee(type, timeIn, timeOut = new Date().toISOString()) {
  const ms = Math.max(0, new Date(timeOut) - new Date(timeIn));
  const hours = Math.max(1, Math.ceil(ms / 3600000));
  const { first, next } = RATES[type];
  return { minutes: Math.floor(ms / 60000), hours, rate: first, nextRate: next, amount: first + (hours - 1) * next };
}

module.exports = { RATES, cleanRate, addRate, dropRate, setRates, computeFee };
