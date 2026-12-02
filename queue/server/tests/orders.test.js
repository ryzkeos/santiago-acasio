import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/db/connection.js';
import { rebuildQueues, snapshot } from '../src/queues/queueManager.js';
import { resetDb, loginAs } from './helpers.js';

let admin, clerk;
const as = (t) => ({ Authorization: `Bearer ${t}` });
const stockOf = (id) => db.prepare('SELECT stock FROM products WHERE id = ?').get(id).stock;
const allStock = () => db.prepare('SELECT id, stock FROM products ORDER BY id').all();
const names = (q) => snapshot()[q].items.map((o) => o.customerName);

// Product 2 = Iron Owl (1299c, stock 8), 3 = Quantum Kid (899c, stock 12), 4 = stock 0, 1 = stock 1.
const place = (name, items = [{ productId: 2, quantity: 1 }], token = clerk) =>
  request(app).post('/api/orders').set(as(token))
    .send({ customer: { name, phone: '555-0100' }, items });

beforeEach(async () => {
  resetDb();
  rebuildQueues();
  admin = await loginAs(request, app, 'admin', 'admin123');
  clerk = await loginAs(request, app, 'clerk', 'clerk123');
});

describe('creating orders', () => {
  it('deducts stock and puts the order at the tail of onProcess', async () => {
    await place('A');
    const res = await place('B', [{ productId: 2, quantity: 2 }, { productId: 3, quantity: 1 }]);
    expect(res.status).toBe(201);
    expect(res.body.position).toBe(2);
    expect(res.body.order).toMatchObject({ orderNo: 'ORD-0002', status: 'ON_PROCESS', totalCents: 2 * 1299 + 899 });
    expect(stockOf(2)).toBe(8 - 1 - 2);
    expect(stockOf(3)).toBe(11);
    expect(names('onProcess')).toEqual(['A', 'B']);
  });

  it('merges duplicate productIds', async () => {
    const res = await place('A', [{ productId: 2, quantity: 1 }, { productId: 2, quantity: 2 }]);
    expect(res.status).toBe(201);
    expect(stockOf(2)).toBe(5);
    expect(res.body.order.items).toHaveLength(1);
  });

  it('rejects the whole order when any line is short, changing nothing', async () => {
    const before = allStock();
    const res = await place('A', [{ productId: 2, quantity: 1 }, { productId: 1, quantity: 3 }]);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(res.body.error.message).toContain('Captain Nebula #1: requested 3, available 1');
    expect(allStock()).toEqual(before);
    expect(snapshot().onProcess.size).toBe(0);
    expect(db.prepare('SELECT COUNT(*) n FROM orders').get().n).toBe(0);
  });

  it('rejects a stock-0 product with 409', async () => {
    const res = await place('A', [{ productId: 4, quantity: 1 }]);
    expect(res.status).toBe(409);
  });

  it('404 PRODUCT_NOT_FOUND for an unknown product', async () => {
    const res = await place('A', [{ productId: 999, quantity: 1 }]);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it.each([
    ['empty items', { customer: { name: 'A', phone: '1' }, items: [] }],
    ['missing phone', { customer: { name: 'A' }, items: [{ productId: 2, quantity: 1 }] }],
    ['zero quantity', { customer: { name: 'A', phone: '1' }, items: [{ productId: 2, quantity: 0 }] }],
  ])('400 for %s', async (_n, body) => {
    const res = await request(app).post('/api/orders').set(as(clerk)).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('an admin calling POST /api/orders gets 403', async () => {
    expect((await place('A', undefined, admin)).status).toBe(403);
  });

  it('GET /api/orders/:id returns the order with items', async () => {
    const { body } = await place('A');
    const res = await request(app).get(`/api/orders/${body.order.id}`).set(as(admin));
    expect(res.status).toBe(200);
    expect(res.body.items[0]).toMatchObject({ productId: 2, quantity: 1, unitPriceCents: 1299, title: 'The Iron Owl #12' });
    expect((await request(app).get('/api/orders/999').set(as(admin))).status).toBe(404);
  });
});

describe('processing and claiming', () => {
  it('process-next moves orders A, B, C to claim in the same order', async () => {
    for (const n of ['A', 'B', 'C']) await place(n);
    for (let i = 0; i < 3; i++) {
      const res = await request(app).post('/api/queues/on-process/next').set(as(clerk));
      expect(res.status).toBe(200);
      expect(res.body.order.status).toBe('READY');
    }
    expect(names('onProcess')).toEqual([]);
    expect(names('claim')).toEqual(['A', 'B', 'C']);
  });

  it('claim-next records exactly one sale matching the total', async () => {
    await place('A', [{ productId: 2, quantity: 2 }]);
    await request(app).post('/api/queues/on-process/next').set(as(clerk));
    const res = await request(app).post('/api/queues/claim/next').set(as(clerk));
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('CLAIMED');
    expect(res.body.sale.totalCents).toBe(2598);
    expect(db.prepare('SELECT COUNT(*) n FROM sales').get().n).toBe(1);
    expect(snapshot().claim.size).toBe(0);
  });

  it('only the front is claimed (FIFO)', async () => {
    await place('A');
    await place('B');
    await request(app).post('/api/queues/on-process/next').set(as(clerk));
    await request(app).post('/api/queues/on-process/next').set(as(clerk));
    const res = await request(app).post('/api/queues/claim/next').set(as(clerk));
    expect(res.body.order.customerName).toBe('A');
    expect(names('claim')).toEqual(['B']);
  });

  it('empty queues → 409 QUEUE_EMPTY', async () => {
    for (const path of ['/api/queues/on-process/next', '/api/queues/claim/next']) {
      const res = await request(app).post(path).set(as(clerk));
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('QUEUE_EMPTY');
    }
  });

  it('process and claim never change stock', async () => {
    await place('A', [{ productId: 2, quantity: 2 }]);
    const after = allStock();
    await request(app).post('/api/queues/on-process/next').set(as(clerk));
    expect(allStock()).toEqual(after);
    await request(app).post('/api/queues/claim/next').set(as(clerk));
    expect(allStock()).toEqual(after);
  });

  it('admins cannot run clerk operations but can view queues', async () => {
    expect((await request(app).post('/api/queues/on-process/next').set(as(admin))).status).toBe(403);
    expect((await request(app).post('/api/queues/claim/next').set(as(admin))).status).toBe(403);
    const res = await request(app).get('/api/queues').set(as(admin));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ onProcess: { size: 0, isEmpty: true, front: null, items: [] } });
  });

  it('a failed DB write leaves the queue untouched', async () => {
    await place('A');
    // Simulate the order having left ON_PROCESS behind the queue's back.
    db.prepare("UPDATE orders SET status = 'CLAIMED'").run();
    const res = await request(app).post('/api/queues/on-process/next').set(as(clerk));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('STATE_CONFLICT');
    expect(names('onProcess')).toEqual(['A']);
    expect(snapshot().claim.size).toBe(0);
  });
});

describe('rebuild from the database', () => {
  it('restores onProcess [B, C] and claim [A] after a restart', async () => {
    for (const n of ['A', 'B', 'C']) await place(n);
    await request(app).post('/api/queues/on-process/next').set(as(clerk));
    rebuildQueues();
    expect(names('onProcess')).toEqual(['B', 'C']);
    expect(names('claim')).toEqual(['A']);
  });
});
