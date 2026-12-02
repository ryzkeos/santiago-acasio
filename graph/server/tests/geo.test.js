import { describe, test, expect } from 'vitest';
import { BOUNDS, unitsToLatLng, latLngToUnits } from '../../client/src/services/geo.js';

describe('geo', () => {
  test('the corners of the map units are the corners of the OpenStreetMap box', () => {
    const [lat0, lng0] = unitsToLatLng(0, 0);
    expect(lat0).toBeCloseTo(BOUNDS.north, 9);
    expect(lng0).toBeCloseTo(BOUNDS.west, 9);
    const [lat1, lng1] = unitsToLatLng(1000, 600);
    expect(lat1).toBeCloseTo(BOUNDS.south, 9);
    expect(lng1).toBeCloseTo(BOUNDS.east, 9);
  });

  test('converting there and back returns the same map units', () => {
    for (const [x, y] of [[0, 0], [1000, 600], [348, 218], [776, 110], [455.5, 398.25]]) {
      const back = latLngToUnits(...unitsToLatLng(x, y));
      expect(back.x).toBeCloseTo(x, 6);
      expect(back.y).toBeCloseTo(y, 6);
    }
  });

  test('points far outside the box convert back too', () => {
    for (const [x, y] of [[-250000, 3900000], [5000, -90000], [3900000, 1200000]]) {
      const back = latLngToUnits(...unitsToLatLng(x, y));
      expect(back.x).toBeCloseTo(x, 3);
      expect(back.y).toBeCloseTo(y, 3);
    }
  });

  test('100 units are about 1 km on the ground', () => {
    const [latA, lngA] = unitsToLatLng(500, 300);
    const [, lngB] = unitsToLatLng(600, 300);
    const [latC] = unitsToLatLng(500, 400);
    const kmEast = (lngB - lngA) * 111.32 * Math.cos((latA * Math.PI) / 180);
    const kmSouth = (latA - latC) * 110.6;
    expect(kmEast).toBeGreaterThan(0.95);
    expect(kmEast).toBeLessThan(1.05);
    expect(kmSouth).toBeGreaterThan(0.95);
    expect(kmSouth).toBeLessThan(1.05);
  });
});
