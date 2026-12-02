import { HttpError } from '../middleware/error.js';

const fail = (field, msg) => new HttpError(400, 'VALIDATION_ERROR', `${field} ${msg}`);

export function str(field, v) {
  if (typeof v !== 'string' || !v.trim()) throw fail(field, 'is required.');
  return v.trim();
}
export function int(field, v, min) {
  if (!Number.isInteger(v) || v < min) throw fail(field, `must be an integer of ${min} or more.`);
  return v;
}
/** Empty → null; otherwise must be an http(s) URL. */
export function coverUrl(v) {
  if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) return null;
  if (typeof v !== 'string' || !/^https?:\/\//.test(v.trim())) {
    throw fail('coverUrl', 'must start with http:// or https://.');
  }
  return v.trim();
}
