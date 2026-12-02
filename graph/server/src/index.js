import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApp } from './app.js';
import { PORT, DB_PATH } from './config.js';
import { openDb } from './db/connection.js';
import { createGraphStore } from './services/graphStore.js';

const isProd = process.argv.includes('--prod');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = openDb(DB_PATH);
const graphStore = createGraphStore(db);
graphStore.rebuild();
if (db.prepare('SELECT COUNT(*) AS n FROM sellers').get().n === 0) {
  console.log('Database is empty. Run "npm run seed" to load demo data.');
}

const app = createApp({ db, graphStore });

if (isProd) {
  const distDir = path.resolve('client/dist');
  app.use(express.static(distDir));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'spa',
    configFile: 'vite.config.js',
  });
  app.use(vite.middlewares);
}

app.listen(PORT, () => {
  console.log(`Comic Book Finder running at http://localhost:${PORT}`);
});
