/**
 * Normalizes a title (or business name): trim, collapse whitespace, lowercase.
 * @param {*} s Input text.
 * @returns {string}
 */
export function normalizeTitle(s) {
  return String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}
