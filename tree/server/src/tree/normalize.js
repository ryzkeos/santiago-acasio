export const NAME_PATTERN = /^[A-Za-z0-9 .'-]{1,40}$/;

export function cleanName(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

export function normalizeName(value) {
  return cleanName(value).toLowerCase();
}

export function isValidName(value) {
  return NAME_PATTERN.test(cleanName(value));
}
