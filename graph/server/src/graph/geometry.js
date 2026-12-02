import { MIN_EDGE_KM, UNITS_PER_KM, MIN_PIN_GAP_UNITS } from '../config.js';

/**
 * Euclidean distance between two points in map units.
 * @param {{x:number,y:number}} p
 * @param {{x:number,y:number}} q
 * @returns {number}
 * Time: O(1). Space: O(1).
 */
export function unitsBetween(p, q) {
  return Math.hypot(p.x - q.x, p.y - q.y);
}

/**
 * Edge weight in km: max(MIN_EDGE_KM, round(units / UNITS_PER_KM, 1 decimal)).
 * @param {{x:number,y:number}} p
 * @param {{x:number,y:number}} q
 * @returns {number}
 * Time: O(1). Space: O(1).
 */
export function edgeWeightKm(p, q) {
  return Math.max(MIN_EDGE_KM, Math.round((unitsBetween(p, q) / UNITS_PER_KM) * 10) / 10);
}

/**
 * The k candidates nearest to a point; ties broken by lower numeric id.
 * @param {{x:number,y:number}} point
 * @param {{id:number|string,x:number,y:number}[]} candidates
 * @param {number} k
 * @returns {{id:number|string,x:number,y:number}[]} A new array of at most k candidates.
 * Time: O(n log n). Space: O(n).
 */
export function kNearest(point, candidates, k) {
  return candidates
    .map((c) => ({ c, d: unitsBetween(point, c) }))
    .sort((a, b) => a.d - b.d || Number(a.c.id) - Number(b.c.id))
    .slice(0, k)
    .map((entry) => entry.c);
}

/**
 * True if the point is closer than minUnits to any of the others.
 * @param {{x:number,y:number}} point
 * @param {{x:number,y:number}[]} others
 * @param {number} [minUnits]
 * @returns {boolean}
 * Time: O(n). Space: O(1).
 */
export function isOverlapping(point, others, minUnits = MIN_PIN_GAP_UNITS) {
  return others.some((o) => unitsBetween(point, o) < minUnits);
}
