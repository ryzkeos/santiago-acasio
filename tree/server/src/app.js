import express from 'express';
import { errorMiddleware, notFoundApi } from './errors.js';
import { authRoutes } from './routes/authRoutes.js';
import { groupRoutes } from './routes/groupRoutes.js';

export function createApp({ treeService, authService } = {}) {
  const app = express();

  app.use('/api', express.json({ limit: '20kb' }));
  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });
  if (authService) app.use('/api/auth', authRoutes(authService));
  if (treeService && authService) app.use('/api/groups', groupRoutes(treeService, authService));
  app.use('/api', notFoundApi);
  app.use(errorMiddleware);

  return app;
}
