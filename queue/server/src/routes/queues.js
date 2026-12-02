import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { snapshot, processNext, claimNext } from '../queues/queueManager.js';

export const queuesRouter = Router();
queuesRouter.use(requireAuth);

queuesRouter.get('/', (req, res) => res.json(snapshot()));

// Deliberately only "next": nothing can target a specific order in a queue.
queuesRouter.post('/on-process/next', requireRole('clerk'), (req, res) => {
  res.json({ order: processNext(req.user.id) });
});

queuesRouter.post('/claim/next', requireRole('clerk'), (req, res) => {
  res.json(claimNext(req.user.id));
});
