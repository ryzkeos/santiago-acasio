import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app.js';
import { openDatabase } from './db/database.js';
import { seedIfEmpty } from './db/seed.js';
import { AuthService } from './services/authService.js';
import { TreeService } from './services/treeService.js';

const db = openDatabase();
const seeded = seedIfEmpty(db);
console.log(seeded ? 'Seeded the empty database.' : 'Using the existing database.');
const app = createApp({ treeService: new TreeService(db), authService: new AuthService(db) });
const port = process.env.PORT || 3001;
const clientDir = fileURLToPath(new URL('../../client/dist/', import.meta.url));
const indexFile = join(clientDir, 'index.html');

if (existsSync(indexFile)) {
  app.use(express.static(clientDir));
  app.get(/^(?!\/api(?:\/|$)).*/i, (req, res) => {
    res.sendFile(indexFile);
  });
}

const server = app.listen(port);
server.on('close', () => db.close());
server.on('listening', () => {
  console.log(`Character Pathway listening on http://localhost:${port}`);
});
