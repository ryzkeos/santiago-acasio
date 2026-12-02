import { describe, test, expect } from 'vitest';
import { WeightedGraph } from '../src/graph/WeightedGraph.js';

function buildDemoGraph() {
  const g = new WeightedGraph();
  for (let i = 1; i <= 8; i++) g.addVertex(`S${i}`);
  g.addEdge('S1', 'S3', 2.6);
  g.addEdge('S1', 'S5', 4.0);
  g.addEdge('S2', 'S3', 2.4);
  g.addEdge('S2', 'S4', 1.8);
  g.addEdge('S3', 'S5', 2.0);
  g.addEdge('S3', 'S6', 2.3);
  g.addEdge('S4', 'S6', 3.0);
  g.addEdge('S6', 'S7', 1.9);
  g.addEdge('S4', 'S7', 5.6);
  g.addVertex('YOU');
  g.addEdge('YOU', 'S1', 2.0);
  g.addEdge('YOU', 'S2', 2.2);
  return g;
}

describe('allSimplePaths', () => {
  test('lists every simple route, shortest first, without repeating a vertex', () => {
    const g = buildDemoGraph();
    const routes = g.allSimplePaths('YOU', 'S5');
    expect(routes[0].path).toEqual(['YOU', 'S1', 'S5']);
    expect(routes[0].km).toBeCloseTo(6.0);
    expect(routes.length).toBeGreaterThan(3);
    expect(new Set(routes.map((r) => r.path.join('>'))).size).toBe(routes.length);
    for (const r of routes) {
      expect(new Set(r.path).size).toBe(r.path.length);
      expect(r.path[0]).toBe('YOU');
      expect(r.path.at(-1)).toBe('S5');
    }
    const kms = routes.map((r) => r.km);
    expect(kms).toEqual([...kms].sort((a, b) => a - b));
    expect(routes.map((r) => r.path.join('>'))).toContain('YOU>S2>S3>S5');
  });

  test('its first route agrees with dijkstra', () => {
    const g = buildDemoGraph();
    const { distances } = g.dijkstra('YOU');
    for (const t of ['S3', 'S4', 'S6', 'S7']) {
      expect(g.allSimplePaths('YOU', t)[0].km).toBeCloseTo(distances.get(t));
    }
  });

  test('the limit keeps the shortest routes; unreachable gives none; source equals target gives one', () => {
    const g = buildDemoGraph();
    const all = g.allSimplePaths('YOU', 'S5');
    expect(g.allSimplePaths('YOU', 'S5', 2)).toEqual(all.slice(0, 2));
    expect(g.allSimplePaths('YOU', 'S8')).toEqual([]);
    expect(g.allSimplePaths('YOU', 'YOU')).toEqual([{ path: ['YOU'], km: 0 }]);
    expect(() => g.allSimplePaths('YOU', 'NOPE')).toThrow();
  });
});

describe('WeightedGraph structure', () => {
  test('addVertex adds a vertex', () => {
    const g = new WeightedGraph();
    g.addVertex('A', { x: 1, y: 2 });
    expect(g.hasVertex('A')).toBe(true);
    expect(g.vertices()).toEqual([{ id: 'A', x: 1, y: 2 }]);
  });

  test('duplicate vertex throws', () => {
    const g = new WeightedGraph();
    g.addVertex('A');
    expect(() => g.addVertex('A')).toThrow('Vertex already exists: A');
  });

  test('addEdge is symmetric', () => {
    const g = new WeightedGraph();
    g.addVertex('A');
    g.addVertex('B');
    g.addEdge('A', 'B', 1.5);
    expect(g.hasEdge('A', 'B')).toBe(true);
    expect(g.hasEdge('B', 'A')).toBe(true);
    expect(g.adjacency.get('A').get('B')).toBe(1.5);
    expect(g.adjacency.get('B').get('A')).toBe(1.5);
    expect(g.edges()).toEqual([{ a: 'A', b: 'B', km: 1.5 }]);
  });

  test('duplicate edge throws in either direction', () => {
    const g = new WeightedGraph();
    g.addVertex('A');
    g.addVertex('B');
    g.addEdge('A', 'B', 1);
    expect(() => g.addEdge('A', 'B', 1)).toThrow();
    expect(() => g.addEdge('B', 'A', 1)).toThrow();
  });

  test('edge to a missing vertex throws', () => {
    const g = new WeightedGraph();
    g.addVertex('A');
    expect(() => g.addEdge('A', 'X', 1)).toThrow();
    expect(() => g.addEdge('X', 'A', 1)).toThrow();
    expect(g.hasEdge('A', 'X')).toBe(false);
  });

  test('self-loop throws', () => {
    const g = new WeightedGraph();
    g.addVertex('A');
    expect(() => g.addEdge('A', 'A', 1)).toThrow();
  });

  test.each([0, -1, NaN, Infinity, '2'])('invalid weight %s throws', (km) => {
    const g = new WeightedGraph();
    g.addVertex('A');
    g.addVertex('B');
    expect(() => g.addEdge('A', 'B', km)).toThrow();
  });

  test('getNeighbors returns a copy', () => {
    const g = buildDemoGraph();
    const neighbors = g.getNeighbors('S3');
    expect(neighbors).toEqual([
      { id: 'S1', km: 2.6 },
      { id: 'S2', km: 2.4 },
      { id: 'S5', km: 2.0 },
      { id: 'S6', km: 2.3 },
    ]);
    neighbors.push({ id: 'ZZ', km: 9 });
    neighbors[0].km = 99;
    expect(g.getNeighbors('S3')).toHaveLength(4);
    expect(g.adjacency.get('S3').get('S1')).toBe(2.6);
  });

  test('removeVertex removes the vertex and incident edges', () => {
    const g = buildDemoGraph();
    const before = g.edgeCount;
    g.removeVertex('YOU');
    expect(g.hasVertex('YOU')).toBe(false);
    expect(g.hasEdge('S1', 'YOU')).toBe(false);
    expect(g.getNeighbors('S1').some((n) => n.id === 'YOU')).toBe(false);
    expect(g.getNeighbors('S2').some((n) => n.id === 'YOU')).toBe(false);
    expect(g.edgeCount).toBe(before - 2);
    expect(() => g.removeVertex('YOU')).toThrow();
  });
});

describe('WeightedGraph.dijkstra', () => {
  test('distances from YOU', () => {
    const { distances } = buildDemoGraph().dijkstra('YOU');
    const expected = { S1: 2.0, S2: 2.2, S4: 4.0, S3: 4.6, S5: 6.0, S6: 6.9, S7: 8.8 };
    for (const [id, d] of Object.entries(expected)) {
      expect(distances.get(id)).toBeCloseTo(d, 5);
    }
  });

  test('path through intermediate vertices', () => {
    const { previous } = buildDemoGraph().dijkstra('YOU');
    expect(WeightedGraph.reconstructPath(previous, 'YOU', 'S6')).toEqual(['YOU', 'S1', 'S3', 'S6']);
  });

  test('indirect route beats the direct edge', () => {
    const g = buildDemoGraph();
    const { distances, previous } = g.dijkstra('S4');
    expect(distances.get('S7')).toBeCloseTo(4.9, 5);
    expect(WeightedGraph.reconstructPath(previous, 'S4', 'S7')).toEqual(['S4', 'S6', 'S7']);
    expect(g.adjacency.get('S4').get('S7')).toBe(5.6);
  });

  test('unreachable vertex', () => {
    const { distances, previous, visitOrder } = buildDemoGraph().dijkstra('YOU');
    expect(distances.get('S8')).toBe(Infinity);
    expect(WeightedGraph.reconstructPath(previous, 'YOU', 'S8')).toEqual([]);
    expect(visitOrder).not.toContain('S8');
  });

  test('source to source', () => {
    const { distances, previous } = buildDemoGraph().dijkstra('YOU');
    expect(distances.get('YOU')).toBe(0);
    expect(WeightedGraph.reconstructPath(previous, 'YOU', 'YOU')).toEqual(['YOU']);
  });

  test('equal-distance alternatives keep the first-settled predecessor', () => {
    const { distances, previous } = buildDemoGraph().dijkstra('YOU');
    expect(distances.get('S3')).toBeCloseTo(4.6, 5);
    expect(previous.get('S3')).toBe('S1');
  });

  test('visit order', () => {
    const { visitOrder } = buildDemoGraph().dijkstra('YOU');
    expect(visitOrder).toEqual(['YOU', 'S1', 'S2', 'S4', 'S3', 'S5', 'S6', 'S7']);
  });

  test('invalid source throws', () => {
    expect(() => buildDemoGraph().dijkstra('NOPE')).toThrow('Unknown source vertex: NOPE');
  });
});
