import { describe, test, expect } from 'vitest';
import { edgeWeightKm, kNearest, isOverlapping } from '../src/graph/geometry.js';

describe('geometry', () => {
  test('edgeWeightKm rounds to one decimal', () => {
    expect(edgeWeightKm({ x: 180, y: 330 }, { x: 330, y: 200 })).toBe(2.0);
  });

  test('edgeWeightKm enforces the 0.1 km minimum', () => {
    expect(edgeWeightKm({ x: 0, y: 0 }, { x: 3, y: 0 })).toBe(0.1);
  });

  test('kNearest breaks ties by lower id and returns a new array', () => {
    const candidates = [
      { id: 3, x: 10, y: 0 },
      { id: 1, x: -10, y: 0 },
      { id: 2, x: 50, y: 0 },
    ];
    const result = kNearest({ x: 0, y: 0 }, candidates, 2);
    expect(result.map((c) => c.id)).toEqual([1, 3]);
    expect(result).not.toBe(candidates);
    expect(candidates.map((c) => c.id)).toEqual([3, 1, 2]);
    expect(kNearest({ x: 0, y: 0 }, candidates, 10)).toHaveLength(3);
  });

  test('isOverlapping is true at 29 units and false at 30', () => {
    expect(isOverlapping({ x: 0, y: 0 }, [{ x: 29, y: 0 }])).toBe(true);
    expect(isOverlapping({ x: 0, y: 0 }, [{ x: 30, y: 0 }])).toBe(false);
    expect(isOverlapping({ x: 0, y: 0 }, [])).toBe(false);
  });
});
