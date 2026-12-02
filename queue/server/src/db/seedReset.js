import { pathToFileURL } from 'node:url';
import { db, applySchema } from './connection.js';

export function seedReset(database = db) {
  database.transaction(() => {
    for (const table of ['sales', 'order_items', 'orders', 'products', 'users']) {
      database.exec(`DROP TABLE IF EXISTS ${table}`);
    }
    applySchema(database);
  })();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedReset();
  console.log('All data cleared.');
}
