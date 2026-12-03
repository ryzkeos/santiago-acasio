// DESTRUCTIVE reset + seed. CLI only: never imported by app.js or index.js.
import { pathToFileURL } from 'node:url';
import { openDb, applySchema } from './connection.js';
import { DB_PATH } from '../config.js';
import { normalizeTitle } from '../services/titles.js';
import { sellers, edges, buyers } from './seedData.js';
import { hashPassword } from '../services/auth.js';

// The shared admin account for the Arkeos demo, created with every seed.
export const ADMIN = { username: 'admin@local.com', password: 'admin777', name: 'John Ruenz', contact: '0917 000 0001' };

/**
 * Drops all tables, recreates the schema and inserts the demo data, in one transaction.
 * @param {import('better-sqlite3').Database} db
 * @returns {{sellers:number,edges:number,listings:number,buyers:number}} Inserted counts.
 */
export function seedDatabase(db) {
  const counts = { sellers: 0, edges: 0, listings: 0, buyers: 0 };
  db.transaction(() => {
    for (const table of ['navigations', 'shop_comics', 'shops', 'saved_results', 'listings', 'edges', 'buyers', 'sellers', 'sessions', 'users']) {
      db.exec(`DROP TABLE IF EXISTS ${table}`);
    }
    applySchema(db);

    const addSeller = db.prepare(
      `INSERT INTO sellers (id, name, contact, address, business_name, business_key, x, y, auto_connect)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const addListing = db.prepare('INSERT INTO listings (seller_id, title, title_key, price) VALUES (?, ?, ?, ?)');
    for (const s of sellers) {
      addSeller.run(s.id, s.name, s.contact, s.address, s.businessName, normalizeTitle(s.businessName), s.x, s.y, s.autoConnect);
      counts.sellers++;
      for (const [title, price] of s.listings) {
        addListing.run(s.id, title, normalizeTitle(title), price);
        counts.listings++;
      }
    }

    const addEdge = db.prepare('INSERT INTO edges (a_id, b_id, km) VALUES (?, ?, ?)');
    for (const e of edges) {
      addEdge.run(Math.min(e.a, e.b), Math.max(e.a, e.b), e.km);
      counts.edges++;
    }

    const admin = db.prepare(
      `INSERT INTO users (username, password_hash, name, contact, role) VALUES (?, ?, ?, ?, 'admin')`,
    );
    admin.run(ADMIN.username, hashPassword(ADMIN.password), ADMIN.name, ADMIN.contact);
    counts.admin = 1;

    const addBuyer = db.prepare(
      `INSERT INTO buyers (id, name, contact, business_name, looking_for_1, looking_for_2, x, y)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const b of buyers) {
      addBuyer.run(b.id, b.name, b.contact, b.businessName, b.lookingFor1, b.lookingFor2, b.x, b.y);
      counts.buyers++;
    }
  })();
  return counts;
}

function info() {
  const db = openDb(DB_PATH);
  const rows = db.prepare(
    `SELECT s.id, s.business_name AS name, s.address, l.title, l.price
     FROM sellers s LEFT JOIN listings l ON l.seller_id = s.id ORDER BY s.id, l.title`,
  ).all();
  db.close();
  const shops = openDb(DB_PATH);
  console.log('Map Shops');
  for (const s of shops.prepare('SELECT id, name, street FROM shops ORDER BY id').all()) {
    const comics = shops.prepare('SELECT title FROM shop_comics WHERE shop_id = ? ORDER BY title').all(s.id).map((c) => c.title);
    console.log(`  #${s.id} ${s.name}${s.street ? ` · ${s.street}` : ''}: ${comics.join(', ') || 'no comics'}`);
  }
  shops.close();
  console.log('\nDemo Sellers');
  const byId = new Map();
  for (const r of rows) byId.set(r.id, [...(byId.get(r.id) ?? []), r]);
  for (const [id, list] of byId) {
    console.log(`S${id} · ${list[0].name} · ${list[0].address}`);
    for (const l of list) if (l.title) console.log(`  ${l.title} · ₱${l.price}`);
  }
  console.log(`\n${byId.size} sellers, ${rows.filter((r) => r.title).length} listings`);
}

function main() {
  if (process.argv.includes('--info')) return info();
  if (!process.argv.includes('--reset')) {
    console.error('Refusing to run: seeding DELETES all data. Use "npm run seed".');
    process.exit(1);
  }
  console.log(`WARNING: Resetting ${DB_PATH} — all accounts, buyers, sellers, listings, routes and saved results will be deleted.`);
  const db = openDb(DB_PATH);
  const c = seedDatabase(db);
  db.close();
  console.log(
    `Seeded ${c.sellers} sellers, ${c.edges} routes, ${c.listings} listings, ${c.buyers} buyer. Admin: ${ADMIN.username} / ${ADMIN.password}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
