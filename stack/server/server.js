import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { app } from './app.js';
import { openDb } from './db/database.js';
import { init } from './services/stackStore.js';

const port = Number(process.env.PORT) || 3000;

// Load the four stacks from SQLite (seeding empty tables) before taking requests.
const db = openDb(fileURLToPath(new URL(process.env.DB_FILE || 'cbis.db', import.meta.url)));
await init(db, { username: process.env.SEED_ADMIN_USERNAME, password: process.env.SEED_ADMIN_PASSWORD });

app.listen(port, () => {
  console.log(`CBIS API on http://localhost:${port}`);
});
