import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/db/connection.js';
import { resetDb, loginAs } from './helpers.js';

let admin, clerk;
const as = (token) => ({ Authorization: `Bearer ${token}` });
const newProduct = (over = {}) => ({
  title: 'Test Comic', issueNumber: '7', publisher: 'Acme', condition: 'NM',
  priceCents: 1000, stock: 4, ...over,
});

beforeEach(async () => {
  resetDb();
  admin = await loginAs(request, app, 'admin', 'admin123');
  clerk = await loginAs(request, app, 'clerk', 'clerk123');
});

describe('products', () => {
  it('admin creates a product and a clerk can GET it', async () => {
    const created = await request(app).post('/api/products').set(as(admin)).send(newProduct({ coverUrl: '' }));
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: expect.any(Number), ...newProduct(), coverUrl: null });
    const got = await request(app).get(`/api/products/${created.body.id}`).set(as(clerk));
    expect(got.status).toBe(200);
    expect(got.body.title).toBe('Test Comic');
  });

  it('clerk POSTing a product gets 403', async () => {
    const res = await request(app).post('/api/products').set(as(clerk)).send(newProduct());
    expect(res.status).toBe(403);
  });

  it('requires login to list products', async () => {
    expect((await request(app).get('/api/products')).status).toBe(401);
  });

  it('lists sorted by title and filters with ?q= on title or publisher', async () => {
    const all = await request(app).get('/api/products').set(as(clerk));
    const titles = all.body.map((p) => p.title);
    expect(titles).toEqual([...titles].sort());
    const byPublisher = await request(app).get('/api/products?q=gearworks').set(as(clerk));
    expect(byPublisher.body.map((p) => p.title).sort()).toEqual(['Pocket Robots', 'The Velvet Cipher']);
  });

  it('404 for a missing product', async () => {
    const res = await request(app).get('/api/products/9999').set(as(clerk));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it.each([
    ['blank title', { title: '   ' }, 'title'],
    ['negative price', { priceCents: -1 }, 'priceCents'],
    ['fractional price', { priceCents: 9.5 }, 'priceCents'],
    ['negative stock', { stock: -2 }, 'stock'],
    ['bad cover url', { coverUrl: 'ftp://x' }, 'coverUrl'],
  ])('rejects %s with 400 naming the field', async (_n, over, field) => {
    const res = await request(app).post('/api/products').set(as(admin)).send(newProduct(over));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toContain(field);
  });

  it('PATCH updates price but never stock', async () => {
    const before = (await request(app).get('/api/products/2').set(as(admin))).body;
    const res = await request(app).patch('/api/products/2').set(as(admin)).send({ priceCents: 1500, stock: 999 });
    expect(res.status).toBe(200);
    expect(res.body.priceCents).toBe(1500);
    expect(res.body.stock).toBe(before.stock);
  });

  it('restock adds to stock; quantity 0 is a 400', async () => {
    const before = (await request(app).get('/api/products/2').set(as(admin))).body.stock;
    const ok = await request(app).post('/api/products/2/restock').set(as(admin)).send({ quantity: 5 });
    expect(ok.status).toBe(200);
    expect(ok.body.stock).toBe(before + 5);
    const bad = await request(app).post('/api/products/2/restock').set(as(admin)).send({ quantity: 0 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('clerk cannot restock or patch', async () => {
    expect((await request(app).post('/api/products/2/restock').set(as(clerk)).send({ quantity: 1 })).status).toBe(403);
    expect((await request(app).patch('/api/products/2').set(as(clerk)).send({ priceCents: 1 })).status).toBe(403);
  });
});

describe('users', () => {
  it('admin creates a clerk (role forced) who can then log in', async () => {
    const res = await request(app).post('/api/users').set(as(admin))
      .send({ username: 'newbie', fullName: 'New Bie', password: 'secret1', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('clerk');
    expect(JSON.stringify(res.body)).not.toMatch(/hash/);
    expect(await loginAs(request, app, 'newbie', 'secret1')).toEqual(expect.any(String));
  });

  it('duplicate username → 409 USERNAME_TAKEN', async () => {
    const res = await request(app).post('/api/users').set(as(admin))
      .send({ username: 'clerk', fullName: 'Dup', password: 'secret1' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('USERNAME_TAKEN');
  });

  it('rejects a short password', async () => {
    const res = await request(app).post('/api/users').set(as(admin))
      .send({ username: 'x1', fullName: 'X', password: '123' });
    expect(res.status).toBe(400);
  });

  it('lists users without hashes; clerk gets 403', async () => {
    const res = await request(app).get('/api/users').set(as(admin));
    expect(res.body).toHaveLength(2);
    expect(JSON.stringify(res.body)).not.toMatch(/hash/);
    expect((await request(app).get('/api/users').set(as(clerk))).status).toBe(403);
  });

  it('a deactivated clerk can no longer log in', async () => {
    const clerkId = db.prepare("SELECT id FROM users WHERE username='clerk'").get().id;
    const res = await request(app).patch(`/api/users/${clerkId}`).set(as(admin)).send({ active: false });
    expect(res.status).toBe(200);
    expect(res.body.active).toBe(false);
    const login = await request(app).post('/api/auth/login').send({ username: 'clerk', password: 'clerk123' });
    expect(login.status).toBe(401);
  });

  it('admin cannot deactivate themselves', async () => {
    const adminId = db.prepare("SELECT id FROM users WHERE username='admin'").get().id;
    const res = await request(app).patch(`/api/users/${adminId}`).set(as(admin)).send({ active: false });
    expect(res.status).toBe(400);
  });

  it('PATCH can change a password', async () => {
    const clerkId = db.prepare("SELECT id FROM users WHERE username='clerk'").get().id;
    await request(app).patch(`/api/users/${clerkId}`).set(as(admin)).send({ password: 'brandnew1' });
    expect(await loginAs(request, app, 'clerk', 'brandnew1')).toEqual(expect.any(String));
  });
});

describe('sales', () => {
  function insertSale(orderNo, soldAt) {
    const o = db.prepare(
      `INSERT INTO orders (order_no, customer_name, customer_phone, status, total_cents, created_by)
       VALUES (?, 'Cust', '555', 'CLAIMED', 2598, 2)`
    ).run(orderNo);
    db.prepare('INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents, title_snapshot) VALUES (?, 2, 2, 1299, ?)')
      .run(o.lastInsertRowid, 'The Iron Owl #12');
    db.prepare('INSERT INTO sales (order_id, total_cents, clerk_id, sold_at) VALUES (?, 2598, 2, ?)')
      .run(o.lastInsertRowid, soldAt);
  }

  it('returns summary and sales newest first, with items', async () => {
    insertSale('ORD-0001', '2026-01-01 10:00:00.000');
    insertSale('ORD-0002', '2026-02-01 10:00:00.000');
    const res = await request(app).get('/api/sales').set(as(admin));
    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({ count: 2, totalCents: 5196 });
    expect(res.body.sales.map((s) => s.orderNo)).toEqual(['ORD-0002', 'ORD-0001']);
    expect(res.body.sales[0]).toMatchObject({
      customerName: 'Cust', totalCents: 2598, clerkName: 'Front Desk',
      items: [{ title: 'The Iron Owl #12', quantity: 2, unitPriceCents: 1299 }],
    });
  });

  it('filters by from/to date (inclusive)', async () => {
    insertSale('ORD-0001', '2026-01-01 10:00:00.000');
    insertSale('ORD-0002', '2026-02-01 23:59:00.000');
    const res = await request(app).get('/api/sales?from=2026-02-01&to=2026-02-01').set(as(admin));
    expect(res.body.sales.map((s) => s.orderNo)).toEqual(['ORD-0002']);
    expect(res.body.summary.count).toBe(1);
  });

  it('is admin only', async () => {
    expect((await request(app).get('/api/sales').set(as(clerk))).status).toBe(403);
  });
});
