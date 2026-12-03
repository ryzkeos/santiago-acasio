import express from 'express';
import { createApiRouter, apiErrorHandler } from './routes/api.js';
import { createShopsRouter } from './routes/shops.js';
import { createAuthRouter, requireAuth } from './routes/auth.js';

/**
 * Builds the Express app.
 * @param {{ db: object|null, graphStore: object|null }} deps
 */
export function createApp({ db, graphStore }) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  if (db) app.use('/api/auth', createAuthRouter({ db }));
  if (db) app.use('/api', requireAuth(db), createShopsRouter({ db }));
  if (db && graphStore) app.use('/api', requireAuth(db), createApiRouter({ db, graphStore }));

  // JSON 404 for unknown /api routes.
  app.use('/api', (req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found.' } });
  });

  app.use('/api', apiErrorHandler);

  return app;
}
