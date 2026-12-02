import { Router } from 'express';
import { db } from '../db/connection.js';
import { HttpError } from '../middleware/error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const salesRouter = Router();
salesRouter.use(requireAuth, requireRole('admin'));

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function dateParam(name, v) {
  if (v === undefined) return null;
  if (typeof v !== 'string' || !DATE.test(v)) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${name} must be YYYY-MM-DD.`);
  }
  return v;
}

salesRouter.get('/', (req, res) => {
  const from = dateParam('from', req.query.from);
  const to = dateParam('to', req.query.to);

  // sold_at is "YYYY-MM-DD HH:MM:SS.fff", so date() makes both bounds inclusive.
  const rows = db
    .prepare(
      `SELECT s.id, o.id AS orderId, o.order_no AS orderNo, o.customer_name AS customerName,
              s.total_cents AS totalCents, u.full_name AS clerkName, s.sold_at AS soldAt
       FROM sales s
       JOIN orders o ON o.id = s.order_id
       JOIN users u ON u.id = s.clerk_id
       WHERE (@from IS NULL OR date(s.sold_at) >= @from)
         AND (@to IS NULL OR date(s.sold_at) <= @to)
       ORDER BY s.sold_at DESC, s.id DESC`
    )
    .all({ from, to });

  const itemsStmt = db.prepare(
    `SELECT title_snapshot AS title, quantity, unit_price_cents AS unitPriceCents
     FROM order_items WHERE order_id = ? ORDER BY id`
  );
  const sales = rows.map(({ orderId, ...sale }) => ({ ...sale, items: itemsStmt.all(orderId) }));
  const totalCents = sales.reduce((sum, s) => sum + s.totalCents, 0);

  res.json({ summary: { count: sales.length, totalCents }, sales });
});
