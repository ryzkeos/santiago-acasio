import { describe, test, expect, beforeEach, vi } from 'vitest';
import { openDb } from '../src/db/connection.js';
import { seedDatabase } from '../src/db/seed.js';
import { listSellers } from '../src/db/repo.js';
import { buildGraphFromDb } from '../src/services/graphStore.js';
import { search } from '../src/services/discovery.js';

const buyer = (lookingFor1, lookingFor2 = null) => ({ lookingFor1, lookingFor2, x: 230, y: 320 });

let db, graph, sellers;
beforeEach(() => {
  db = openDb(':memory:');
  seedDatabase(db);
  graph = buildGraphFromDb(db);
  sellers = listSellers(db);
});

describe('discovery.search', () => {
  test('matches case-insensitively and exactly, never partially', () => {
    const out = search({ graph, sellers, buyer: buyer('  BATMAN   #1 ') });
    expect(out.results.map((r) => r.sellerId)).toEqual([7, 5]);
    expect(search({ graph, sellers, buyer: buyer('Batman') }).status).toBe('NO_MATCH');
  });

  test('two titles use OR and a seller appears once', () => {
    const out = search({ graph, sellers, buyer: buyer('batman #1', 'Saga #1') });
    expect(out.results.map((r) => r.sellerId)).toEqual([7, 5, 6]);
    expect(out.unreachable.map((r) => r.sellerId)).toEqual([8]);
    expect(out.results[1].matches).toEqual([
      { title: 'Batman #1', price: 420 },
      { title: 'Saga #1', price: 380 },
    ]);
    expect(out.message).toBe('Found 3 seller(s). Nearest: S7 Longbox Lane, 4.1 km. 1 matching seller(s) have no route.');
  });

  test('non-matching sellers are excluded from rows but used as intermediates', () => {
    const out = search({ graph, sellers, buyer: buyer('batman #1', 'Saga #1') });
    const ids = [...out.results, ...out.unreachable].map((r) => r.sellerId);
    expect([1, 2, 3, 4].some((id) => ids.includes(id))).toBe(false);
    expect(out.results[0].path).toContain('S4');
  });

  test('sorted nearest first with the nearest path', () => {
    const out = search({ graph, sellers, buyer: buyer('batman #1', 'Saga #1') });
    expect(out.results.map((r) => r.distanceKm)).toEqual([4.1, 4.2, 6.8]);
    expect(out.nearest).toEqual({ sellerId: 7, label: 'S7', distanceKm: 4.1, path: ['YOU', 'S4', 'S7'] });
    // S6 via S7 (2.4 + 1.7 + 2.7) beats the direct but winding S4-S6 road (2.4 + 4.6).
    expect(out.results[2].path).toEqual(['YOU', 'S4', 'S7', 'S6']);
    expect(out.dijkstra.visitOrder).toEqual(['YOU', 'S2', 'S4', 'S3', 'S7', 'S5', 'S6', 'S1']);
    expect(out.dijkstra.distances.S8).toBeNull();
  });

  test('no match skips Dijkstra and leaves the graph unchanged', () => {
    const spy = vi.spyOn(graph, 'dijkstra');
    const v = graph.vertexCount;
    const e = graph.edgeCount;
    const out = search({ graph, sellers, buyer: buyer('Akira #1') });
    expect(out).toMatchObject({ status: 'NO_MATCH', message: 'No seller has this comic.', dijkstra: null, graph: null, nearest: null });
    expect(spy).not.toHaveBeenCalled();
    expect([graph.vertexCount, graph.edgeCount]).toEqual([v, e]);
  });

  test('only unreachable matches give NO_ROUTE', () => {
    const trimmed = sellers.map((s) =>
      s.id === 5 || s.id === 6 ? { ...s, listings: s.listings.filter((l) => l.title !== 'Saga #1') } : s,
    );
    const out = search({ graph, sellers: trimmed, buyer: buyer('Saga #1') });
    expect(out.status).toBe('NO_ROUTE');
    expect(out.message).toBe('No available route to the matching seller.');
    expect(out.results).toEqual([]);
    expect(out.unreachable.map((r) => r.sellerId)).toEqual([8]);
    expect(out.unreachable[0]).toMatchObject({ distanceKm: null, path: [], reachable: false });
    expect(out.nearest).toBeNull();
  });

  test('the temporary YOU vertex is removed after a search', () => {
    const v = graph.vertexCount;
    const e = graph.edgeCount;
    const spy = vi.spyOn(graph, 'dijkstra');
    search({ graph, sellers, buyer: buyer('batman #1') });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(graph.hasVertex('YOU')).toBe(false);
    expect([graph.vertexCount, graph.edgeCount]).toEqual([v, e]);
  });

  test('YOU is removed even when Dijkstra throws', () => {
    const v = graph.vertexCount;
    const e = graph.edgeCount;
    vi.spyOn(graph, 'dijkstra').mockImplementation(() => {
      throw new Error('boom');
    });
    expect(() => search({ graph, sellers, buyer: buyer('batman #1') })).toThrow('boom');
    expect(graph.hasVertex('YOU')).toBe(false);
    expect([graph.vertexCount, graph.edgeCount]).toEqual([v, e]);
  });

  test('the snapshot includes YOU and exactly 2 temporary edges, never to S8', () => {
    const { graph: snap } = search({ graph, sellers, buyer: buyer('batman #1', 'Saga #1') });
    expect(snap.vertices.find((v) => v.id === 'YOU')).toMatchObject({ kind: 'buyer', x: 230, y: 320 });
    expect(snap.vertices.find((v) => v.id === 'S5').matching).toBe(true);
    expect(snap.vertices.find((v) => v.id === 'S1').matching).toBe(false);
    const temp = snap.edges.filter((e) => e.temporary);
    expect(temp).toHaveLength(2);
    const byOther = Object.fromEntries(temp.map((e) => [e.a === 'YOU' ? e.b : e.a, e.km]));
    expect(byOther).toEqual({ S2: 1.6, S4: 2.4 });
    expect(snap.edges.filter((e) => e.a === 'S8' || e.b === 'S8')).toEqual([]);
    expect(snap.vertices).toHaveLength(9);
    expect(snap.edges).toHaveLength(12);
  });
});
