import { normalizeTitle } from '../services/titles.js';

// Real bookshops from OpenStreetMap (Valenzuela area), with demo comic stock.
export const STARTER_SHOPS = [
  { name: 'National Book Store', street: null, brand: 'National Book Store', lat: 14.6853397, lon: 120.9770559, comics: ['Spider-Man #1', 'Batman #1', 'Saga #1'] },
  { name: 'Pandayan Bookshop', street: 'MacArthur Highway', brand: 'Pandayan Bookshop', lat: 14.6896104, lon: 120.9738822, comics: ['X-Men #1', 'Hellboy #1'] },
  { name: 'CLC Bookshop', street: null, brand: null, lat: 14.6896537, lon: 120.9750476, comics: ['Sandman #1', 'Watchmen #1'] },
  { name: 'Pandayan Bookshop', street: null, brand: null, lat: 14.6949141, lon: 120.9699299, comics: ['Spider-Man #1', 'Spawn #1'] },
  { name: 'Pandayan Bookshop', street: 'General T. de Leon Road', brand: 'Pandayan Bookshop', lat: 14.687785, lon: 120.9991472, comics: ['Batman #1', 'Saga #1', 'Hellboy #1'] },
];

export function seedStarterShops(db) {
  const addShop = db.prepare('INSERT INTO shops (name, street, brand, lat, lon) VALUES (?, ?, ?, ?, ?)');
  const addComic = db.prepare('INSERT INTO shop_comics (shop_id, title, title_key) VALUES (?, ?, ?)');
  db.transaction(() => {
    for (const s of STARTER_SHOPS) {
      const id = addShop.run(s.name, s.street, s.brand, s.lat, s.lon).lastInsertRowid;
      for (const t of s.comics) addComic.run(id, t, normalizeTitle(t));
    }
  })();
}
