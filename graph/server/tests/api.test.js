import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../src/db/connection.js';
import { seedDatabase } from '../src/db/seed.js';
import { createGraphStore, buildGraphFromDb } from '../src/services/graphStore.js';
import { createApp } from '../src/app.js';

let db, store, server, base, cookie;

beforeEach(async () => {
  db = openDb(':memory:');
  seedDatabase(db);
  store = createGraphStore(db);
  store.rebuild();
  server = createApp({ db, graphStore: store }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  cookie = await signUp({ username: 'juan_dc', name: 'Juan Dela Cruz', contact: '0918 222 3344' });
});
afterEach(() => new Promise((resolve) => server.close(resolve)));

const signUp = async (over = {}) => {
  const res = await fetch(base + '/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'maria', password: 'secret123', name: 'Maria Santos', contact: '0917 555 0142', ...over }),
  });
  return res.headers.get('set-cookie').split(';')[0];
};

const call = async (method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

const sellerPayload = (over = {}) => ({
  name: 'Maria Santos',
  contact: '0917 555 0142',
  address: '12 Maria Clara St, Sta. Mesa Heights, QC',
  businessName: 'Kapow Corner II',
  x: 110,
  y: 40,
  listings: [{ title: 'Watchmen #1', price: 550 }],
  ...over,
});
const buyerPayload = (over = {}) => ({
  name: 'Juan Dela Cruz',
  contact: '0918 222 3344',
  lookingFor1: 'batman #1',
  lookingFor2: 'Saga #1',
  x: 230,
  y: 320,
  ...over,
});

describe('API', () => {
  test('search without a pin returns 400', async () => {
    const r = await call('POST', '/api/search', buyerPayload({ x: undefined, y: undefined }));
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Please pin your location first.' } });
  });

  test('search returns the full response from the seed data', async () => {
    const r = await call('POST', '/api/search', buyerPayload());
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('OK');
    expect(r.body.results.map((x) => x.label)).toEqual(['S7', 'S5', 'S6']);
    expect(r.body.nearest.path).toEqual(['YOU', 'S4', 'S7']);
    expect(store.graph.hasVertex('YOU')).toBe(false);
  });

  test('duplicate business name returns 409 DUPLICATE_SELLER', async () => {
    const r = await call('POST', '/api/sellers', sellerPayload({ businessName: 'inkwell books' }));
    expect(r.status).toBe(409);
    expect(r.body.error).toEqual({ code: 'DUPLICATE_SELLER', message: 'Seller already exists.' });
  });

  test('a pin 10 units from S2 returns 409 LOCATION_OVERLAP', async () => {
    const r = await call('POST', '/api/sellers', sellerPayload({ x: 358, y: 218 }));
    expect(r.status).toBe(409);
    expect(r.body.error).toEqual({ code: 'LOCATION_OVERLAP', message: 'Location overlaps an existing location.' });
    const b = await call('POST', '/api/buyers', buyerPayload({ x: 358, y: 218 }));
    expect(b.status).toBe(409);
  });

  test('a valid seller is saved, connected to its 2 nearest, and mirrored in the graph', async () => {
    const r = await call('POST', '/api/sellers', sellerPayload());
    expect(r.status).toBe(201);
    expect(r.body.seller).toMatchObject({ id: 9, label: 'S9', businessName: 'Kapow Corner II' });
    expect(r.body.edges).toEqual([
      { a: 'S9', b: 'S3', km: 2.4 },
      { a: 'S9', b: 'S2', km: 3.0 },
    ]);

    const g = (await call('GET', '/api/graph')).body.graph;
    expect(g.vertices).toHaveLength(9);
    expect(g.edges).toHaveLength(12);
    expect(g.edges).toContainEqual({ a: 'S3', b: 'S9', km: 2.4, temporary: false });
    expect(g.edges).toContainEqual({ a: 'S2', b: 'S9', km: 3.0, temporary: false });

    const rebuilt = buildGraphFromDb(db);
    const key = (e) => `${e.a}-${e.b}`;
    expect(rebuilt.vertices()).toEqual(store.graph.vertices());
    expect(rebuilt.edges().sort((p, q) => key(p).localeCompare(key(q)))).toEqual(
      store.graph.edges().sort((p, q) => key(p).localeCompare(key(q))),
    );
  });

  test('seller validation messages', async () => {
    const msg = async (over) => (await call('POST', '/api/sellers', sellerPayload(over))).body.error?.message;
    expect(await msg({ businessName: '' })).toBe('Please fill in all required fields.');
    expect(await msg({ address: '' })).toBe('Please fill in all required fields.');
    expect(await msg({ listings: [{ title: 'A', price: 0 }] })).toBe('Please enter a valid price.');
    expect(await msg({ listings: [{ title: 'A', price: 1 }, { title: ' a ', price: 2 }] })).toBe('Each comic can only be listed once.');
    expect(await msg({ x: undefined })).toBe('Please pin your location first.');
  });

  test('buyers are saved and GET /api/sellers lists sellers', async () => {
    const b = await call('POST', '/api/buyers', buyerPayload());
    expect(b.status).toBe(201);
    expect(b.body.buyer).toMatchObject({ id: 2, name: 'Juan Dela Cruz', businessName: null });
    const s = await call('GET', '/api/sellers');
    expect(s.body.sellers).toHaveLength(8);
    expect(s.body.sellers[4]).toMatchObject({ id: 5, label: 'S5', businessName: 'Northside Variants' });
  });

  test('saving a result re-runs the search and checks route and match', async () => {
    const ok = await call('POST', '/api/results', { buyerId: 1, sellerId: 5 });
    expect(ok.status).toBe(201);
    expect(ok.body.savedResult).toMatchObject({ buyerId: 1, sellerId: 5, distanceKm: 4.2, path: ['YOU', 'S2', 'S5'] });
    expect(db.prepare('SELECT COUNT(*) AS n FROM saved_results').get().n).toBe(1);

    const noRoute = await call('POST', '/api/results', { buyerId: 1, sellerId: 8 });
    expect([noRoute.status, noRoute.body.error.code]).toEqual([409, 'NO_ROUTE']);
    const notMatch = await call('POST', '/api/results', { buyerId: 1, sellerId: 1 });
    expect([notMatch.status, notMatch.body.error.code]).toEqual([409, 'NOT_A_MATCH']);
    expect((await call('POST', '/api/results', { buyerId: 99, sellerId: 5 })).status).toBe(404);
    expect((await call('POST', '/api/results', { buyerId: 1, sellerId: 99 })).status).toBe(404);
  });

  test('a pin can be placed anywhere, far outside the original map box', async () => {
    const far = { x: -250000, y: 3900000 };
    const s = await call('POST', '/api/search', buyerPayload(far));
    expect(s.status).toBe(200);
    expect(s.body.results.length).toBeGreaterThan(0);
    expect(s.body.results[0].distanceKm).toBeGreaterThan(1000);
    expect((await call('POST', '/api/buyers', buyerPayload(far))).status).toBe(201);
    const seller = await call('POST', '/api/sellers', sellerPayload({ x: -1200, y: 8000 }));
    expect(seller.status).toBe(201);
    expect(seller.body.edges).toHaveLength(2);
  });

  test('pins must still be whole numbers of a sane size', async () => {
    const msg = async (over) => (await call('POST', '/api/search', buyerPayload(over))).body.error?.message;
    expect(await msg({ x: 1.5 })).toBe('Please pin your location first.');
    expect(await msg({ y: '300' })).toBe('Please pin your location first.');
    expect(await msg({ x: 1e9 })).toBe('Please pin your location first.');
    expect(await msg({ y: -1e9 })).toBe('Please pin your location first.');
    expect(await msg({ x: null })).toBe('Please pin your location first.');
  });

  test('every matching seller lists all its routes, shortest first and only that one recommended', async () => {
    const r = await call('POST', '/api/search', buyerPayload());
    const s5 = r.body.results.find((x) => x.sellerId === 5);
    expect(s5.routes.length).toBeGreaterThan(1);
    expect(s5.routes[0]).toEqual({ path: ['YOU', 'S2', 'S5'], distanceKm: 4.2, recommended: true });
    expect(s5.routes.slice(1).every((x) => x.recommended === false)).toBe(true);
    const kms = s5.routes.map((x) => x.distanceKm);
    expect(kms).toEqual([...kms].sort((a, b) => a - b));
    expect(new Set(s5.routes.map((x) => x.path.join('>'))).size).toBe(s5.routes.length);
    for (const row of r.body.results) expect(row.routes[0].path).toEqual(row.path);
    expect(r.body.unreachable.every((x) => x.routes.length === 0)).toBe(true);
  });

  test('saving a result stores the route the buyer picked, and rejects a route that is not available', async () => {
    const search = (await call('POST', '/api/search', buyerPayload({ x: 230, y: 320 }))).body;
    const s5 = search.results.find((x) => x.sellerId === 5);
    const picked = s5.routes[1];
    const ok = await call('POST', '/api/results', { buyerId: 1, sellerId: 5, path: picked.path });
    expect(ok.status).toBe(201);
    expect(ok.body.savedResult).toMatchObject({ path: picked.path, distanceKm: picked.distanceKm });
    const row = db.prepare('SELECT path, distance_km FROM saved_results WHERE id = ?').get(ok.body.savedResult.id);
    expect([JSON.parse(row.path), row.distance_km]).toEqual([picked.path, picked.distanceKm]);

    const fake = await call('POST', '/api/results', { buyerId: 1, sellerId: 5, path: ['YOU', 'S1', 'S5'] });
    expect([fake.status, fake.body.error.code]).toEqual([409, 'INVALID_ROUTE']);
    const junk = await call('POST', '/api/results', { buyerId: 1, sellerId: 5, path: 'nope' });
    expect(junk.status).toBe(400);
  });

  test('unknown /api routes and bad JSON return JSON errors', async () => {
    expect((await call('GET', '/api/unknown')).body.error.code).toBe('NOT_FOUND');
    const bad = await fetch(base + '/api/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe('VALIDATION_ERROR');
  });

  test('buyers and searches use the account details, not the request body', async () => {
    const b = await call('POST', '/api/buyers', buyerPayload({ name: 'Someone Else', contact: '0999 000 1111', businessName: 'Fake Shop' }));
    expect(b.body.buyer).toMatchObject({ name: 'Juan Dela Cruz', contact: '0918 222 3344', businessName: null });
    expect(db.prepare('SELECT user_id FROM buyers WHERE id = ?').get(b.body.buyer.id).user_id).toBe(1);
    const noName = await call('POST', '/api/search', buyerPayload({ name: undefined, contact: undefined }));
    expect(noName.status).toBe(200);
  });

  test('a store uses the account details, saves the business name to the account, and only one is allowed', async () => {
    const r = await call('POST', '/api/sellers', sellerPayload({ name: 'Ignored', contact: '0999 000 1111' }));
    expect(r.status).toBe(201);
    expect(db.prepare('SELECT name, contact, owner_user_id AS owner FROM sellers WHERE id = ?').get(r.body.seller.id)).toEqual({
      name: 'Juan Dela Cruz', contact: '0918 222 3344', owner: 1,
    });
    expect(db.prepare('SELECT business_name AS b FROM users WHERE id = 1').get().b).toBe('Kapow Corner II');
    expect((await call('GET', '/api/auth/me')).body.user.businessName).toBe('Kapow Corner II');

    const again = await call('POST', '/api/sellers', sellerPayload({ businessName: 'Another Shop', x: 700, y: 500 }));
    expect([again.status, again.body.error.code]).toEqual([409, 'STORE_EXISTS']);
  });

  test('an account that already has a business name ignores the one in the request', async () => {
    cookie = await signUp({ username: 'owner2', businessName: 'Panel Pals' });
    const r = await call('POST', '/api/sellers', sellerPayload({ businessName: 'Hijack' }));
    expect(r.body.seller.businessName).toBe('Panel Pals');
  });

  test('a failed graph sync triggers a rebuild from SQLite', async () => {
    store.graph.addEdge = () => {
      throw new Error('sync boom');
    };
    const r = await call('POST', '/api/sellers', sellerPayload());
    expect(r.status).toBe(201);
    expect(store.graph.vertexCount).toBe(9);
    expect(store.graph.edgeCount).toBe(12);
  });

  test('an unavailable graph returns 503', async () => {
    store.ready = false;
    store.rebuild = () => {};
    const r = await call('GET', '/api/graph');
    expect([r.status, r.body.error.code]).toEqual([503, 'GRAPH_UNAVAILABLE']);
  });
});
