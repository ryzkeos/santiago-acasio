import { describe, it, expect } from 'vitest';
import bcrypt from 'bcryptjs';
import { db } from '../src/db/connection.js';
import { seed } from './fixtures.js';
import { seed as seedAdmin, ADMIN } from '../src/db/seed.js';
import { seedInfo } from '../src/db/seedInfo.js';
import { seedReset } from '../src/db/seedReset.js';

const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

describe('database', () => {
  it('uses the in-memory database during tests', () => {
    expect(db.name).toBe(':memory:');
  });

  it('creates every table on import', () => {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all()
      .map((row) => row.name);
    expect(tables).toEqual(['order_items', 'orders', 'products', 'sales', 'users']);
  });

  it('turns on foreign keys', () => {
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
  });

  it('seeds 2 users, 8 products and no orders', () => {
    seed(db);
    expect(count('users')).toBe(2);
    expect(count('products')).toBe(8);
    expect(count('orders')).toBe(0);
    expect(count('sales')).toBe(0);
  });

  it('stores bcrypt hashes that match the seeded passwords', () => {
    seed(db);
    const admin = db.prepare("SELECT * FROM users WHERE username = 'admin'").get();
    const clerk = db.prepare("SELECT * FROM users WHERE username = 'clerk'").get();
    expect(admin.role).toBe('admin');
    expect(clerk.role).toBe('clerk');
    expect(bcrypt.compareSync('admin123', admin.password_hash)).toBe(true);
    expect(bcrypt.compareSync('clerk123', clerk.password_hash)).toBe(true);
  });

  it('seeds products that fit the demo rules', () => {
    seed(db);
    const products = db.prepare('SELECT * FROM products').all();
    const prices = products.map((p) => p.price_cents);
    expect(Math.min(...prices)).toBe(499);
    expect(Math.max(...prices)).toBe(25000);
    expect(products.some((p) => p.stock === 0)).toBe(true);
    expect(products.every((p) => p.stock >= 0 && p.stock <= 12)).toBe(true);
    expect(products.filter((p) => p.cover_url !== null)).toHaveLength(3);
  });

  it('resets cleanly when run twice', () => {
    seed(db);
    db.prepare(
      "INSERT INTO orders (order_no, customer_name, customer_phone, status, total_cents, created_by) VALUES ('ORD-9999', 'Temp', '000', 'ON_PROCESS', 100, 1)"
    ).run();
    seed(db);
    expect(count('users')).toBe(2);
    expect(count('products')).toBe(8);
    expect(count('orders')).toBe(0);
  });

  it('seed, seed:info and seed:reset work in order', () => {
    seedReset(db);
    seedAdmin(db);
    seedAdmin(db);
    expect(count('users')).toBe(1);
    const admin = db.prepare('SELECT * FROM users').get();
    expect(bcrypt.compareSync(ADMIN.password, admin.password_hash)).toBe(true);
    expect(seedInfo()).toBe(true);
    expect(seedInfo()).toBe(false);
    expect([count('products'), count('orders'), count('sales')]).toEqual([8, 6, 2]);
    seedReset(db);
    expect(count('users') + count('products') + count('orders')).toBe(0);
  });
});
