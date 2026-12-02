import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { db } from './connection.js';
import { seed } from './seed.js';
import { createOrder, processNext, claimNext, rebuildQueues } from '../queues/queueManager.js';

export const CLERK = { username: 'clerk@local.com', password: 'clerk777', fullName: 'Front Desk' };

// Made-up publishers and titles. Mesa Verde has stock 0 to show a rejected order.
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

const customers = ['Ana Cruz', 'Ben Santos', 'Carla Reyes', 'Diego Ramos', 'Ella Garcia', 'Marco Lim'];

export function seedInfo() {
  if (db.prepare('SELECT 1 FROM products').get() || db.prepare('SELECT 1 FROM orders').get()) return false;
  seed();

  db.prepare(
    `INSERT OR IGNORE INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, 'clerk')`
  ).run(CLERK.username, bcrypt.hashSync(CLERK.password, 10), CLERK.fullName);
  const clerkId = db.prepare('SELECT id FROM users WHERE username = ?').get(CLERK.username).id;

  const insert = db.prepare(
    `INSERT INTO products (title, issue_number, publisher, condition, price_cents, stock, cover_url)
     VALUES (@title, @issue_number, @publisher, @condition, @price_cents, @stock, @cover_url)`
  );
  const ids = products.map((p) => insert.run(p).lastInsertRowid);

  rebuildQueues();
  const picks = [1, 2, 5, 7, 4, 1];
  customers.forEach((name, i) => {
    createOrder({
      customer: { name, phone: `0917000000${i + 1}` },
      items: [{ productId: Number(ids[picks[i]]), quantity: 1 }],
      clerkId,
    });
  });
  for (let i = 0; i < 4; i++) processNext(clerkId);
  for (let i = 0; i < 2; i++) claimNext(clerkId);
  return true;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(seedInfo()
    ? `Mock data added. Clerk: ${CLERK.username} / ${CLERK.password}`
    : 'Data already exists. Run npm run seed:reset first.');
}
