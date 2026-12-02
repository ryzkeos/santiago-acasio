import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { db, applySchema } from './connection.js';

const users = [
  { username: 'admin', password: 'admin123', full_name: 'Store Owner', role: 'admin' },
  { username: 'clerk', password: 'clerk123', full_name: 'Front Desk', role: 'clerk' },
];

// Made-up publishers and titles. Mesa Verde has stock 0 to demo a rejected order.
const products = [
  { title: 'Captain Nebula', issue_number: '1', publisher: 'Starlight Comics', condition: 'CGC 9.8', price_cents: 25000, stock: 1, cover_url: 'https://placehold.co/300x450/4338CA/FFFFFF?text=Captain+Nebula' },
  { title: 'The Iron Owl', issue_number: '12', publisher: 'Nightfall Press', condition: 'NM 9.4', price_cents: 1299, stock: 8, cover_url: 'https://placehold.co/300x450/0F172A/FFFFFF?text=The+Iron+Owl' },
  { title: 'Quantum Kid', issue_number: '300', publisher: 'Starlight Comics', condition: 'VF', price_cents: 899, stock: 12, cover_url: 'https://placehold.co/300x450/15803D/FFFFFF?text=Quantum+Kid' },
  { title: 'Mesa Verde Rangers', issue_number: '5', publisher: 'Dustbowl Studios', condition: 'VF 8.0', price_cents: 1550, stock: 0, cover_url: null },
  { title: 'Hollow Moon', issue_number: 'Annual 2', publisher: 'Nightfall Press', condition: 'NM 9.2', price_cents: 2400, stock: 3, cover_url: null },
  { title: 'Pocket Robots', issue_number: '44', publisher: 'Gearworks Comics', condition: 'FN 6.0', price_cents: 499, stock: 10, cover_url: null },
  { title: 'The Velvet Cipher', issue_number: '1', publisher: 'Gearworks Comics', condition: 'CGC 9.6', price_cents: 12000, stock: 2, cover_url: null },
  { title: 'Tidebreaker', issue_number: '27', publisher: 'Dustbowl Studios', condition: 'VG 4.0', price_cents: 650, stock: 6, cover_url: null },
];

/** Drops every table, recreates the schema and inserts the demo data. */
export function seed(database = db) {
  const reset = database.transaction(() => {
    // Children first, so foreign keys never block a drop.
    for (const table of ['sales', 'order_items', 'orders', 'products', 'users']) {
      database.exec(`DROP TABLE IF EXISTS ${table}`);
    }
    applySchema(database);

    const insertUser = database.prepare(
      'INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)'
    );
    for (const u of users) {
      insertUser.run(u.username, bcrypt.hashSync(u.password, 10), u.full_name, u.role);
    }

    const insertProduct = database.prepare(
      `INSERT INTO products (title, issue_number, publisher, condition, price_cents, stock, cover_url)
       VALUES (@title, @issue_number, @publisher, @condition, @price_cents, @stock, @cover_url)`
    );
    for (const p of products) insertProduct.run(p);
  });
  reset();

  const count = (table) => database.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
  return {
    users: count('users'),
    products: count('products'),
    orders: count('orders'),
    sales: count('sales'),
  };
}

// Only seed when run directly (npm run seed), not when imported by tests.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const counts = seed();
  console.log(`Seeded ${db.name}`);
  console.log(
    `users: ${counts.users} · products: ${counts.products} · orders: ${counts.orders} · sales: ${counts.sales}`
  );
}
