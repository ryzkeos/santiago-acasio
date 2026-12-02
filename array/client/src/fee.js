// Fee display helpers. The rule matches server/rates.js: every started hour counts, minimum 1 hour.
// rate = first hour, nextRate = each hour after it.

export function computeFee(rate, timeIn, timeOut = Date.now(), nextRate = rate) {
  const ms = Math.max(0, new Date(timeOut) - new Date(timeIn));
  const hours = Math.max(1, Math.ceil(ms / 3600000));
  return { minutes: Math.floor(ms / 60000), hours, amount: rate + (hours - 1) * nextRate };
}

export function peso(n) {
  return '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// 135 → '2 hr 15 min', 45 → '45 min', 120 → '2 hr'
export function duration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function dateTime(iso) {
  return new Date(iso).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
}
