// Parking rates (pesos per hour) and the fee rule. Change the numbers here to change the prices.
const RATES = { MOTORCYCLE: 20, ELECTRIC: 30, CAR: 40 };

// Every hour or part of an hour counts as a full hour, and the minimum charge is 1 hour.
// 1h 10m -> 2 hours. Returns { minutes, hours, rate, amount }.
function computeFee(type, timeIn, timeOut = new Date().toISOString()) {
  const ms = Math.max(0, new Date(timeOut) - new Date(timeIn));
  const hours = Math.max(1, Math.ceil(ms / 3600000));
  const rate = RATES[type];
  return { minutes: Math.floor(ms / 60000), hours, rate, amount: hours * rate };
}

module.exports = { RATES, computeFee };
