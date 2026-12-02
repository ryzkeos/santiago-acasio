import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createOrder, getOrder } from '../queues/queueManager.js';

export const ordersRouter = Router();
ordersRouter.use(requireAuth);

ordersRouter.post('/', requireRole('clerk'), (req, res) => {
  const { customer, items } = req.body || {};
  res.status(201).json(createOrder({ customer, items, clerkId: req.user.id }));
});

ordersRouter.get('/:id', (req, res) => res.json(getOrder(Number(req.params.id))));
