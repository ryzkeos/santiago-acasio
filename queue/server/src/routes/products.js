import { Router } from 'express';
import { db } from '../db/connection.js';
import { HttpError } from '../middleware/error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { str, int, coverUrl } from './validate.js';

export const productsRouter = Router();
productsRouter.use(requireAuth);

const SELECT = `SELECT id, title, issue_number AS issueNumber, publisher, condition,
  price_cents AS priceCents, stock, cover_url AS coverUrl FROM products`;

function findProduct(id) {
  const p = db.prepare(`${SELECT} WHERE id = ?`).get(id);
  if (!p) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');
  return p;
}

productsRouter.get('/', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const like = `%${q}%`;
  const rows = db
    .prepare(`${SELECT} WHERE title LIKE ? OR publisher LIKE ? ORDER BY title, issue_number`)
    .all(like, like);
  res.json(rows);
});

productsRouter.get('/:id', (req, res) => res.json(findProduct(req.params.id)));

productsRouter.post('/', requireRole('admin'), (req, res) => {
  const b = req.body || {};
  const p = {
    title: str('title', b.title),
    issue: str('issueNumber', b.issueNumber),
    publisher: str('publisher', b.publisher),
    condition: str('condition', b.condition),
    price: int('priceCents', b.priceCents, 0),
    stock: int('stock', b.stock, 0),
    cover: coverUrl(b.coverUrl),
  };
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO products (title, issue_number, publisher, condition, price_cents, stock, cover_url)
       VALUES (@title, @issue, @publisher, @condition, @price, @stock, @cover)`
    )
    .run(p);
  res.status(201).json(findProduct(lastInsertRowid));
});

// Stock is deliberately not patchable: it only changes via restock or an order.
productsRouter.patch('/:id', requireRole('admin'), (req, res) => {
  const current = findProduct(req.params.id);
  const b = req.body || {};
  const next = {
    id: current.id,
    title: b.title !== undefined ? str('title', b.title) : current.title,
    issue: b.issueNumber !== undefined ? str('issueNumber', b.issueNumber) : current.issueNumber,
    publisher: b.publisher !== undefined ? str('publisher', b.publisher) : current.publisher,
    condition: b.condition !== undefined ? str('condition', b.condition) : current.condition,
    price: b.priceCents !== undefined ? int('priceCents', b.priceCents, 0) : current.priceCents,
    cover: b.coverUrl !== undefined ? coverUrl(b.coverUrl) : current.coverUrl,
  };
  db.prepare(
    `UPDATE products SET title=@title, issue_number=@issue, publisher=@publisher, condition=@condition,
     price_cents=@price, cover_url=@cover, updated_at=datetime('now') WHERE id=@id`
  ).run(next);
  res.json(findProduct(current.id));
});

productsRouter.post('/:id/restock', requireRole('admin'), (req, res) => {
  const product = findProduct(req.params.id);
  const quantity = int('quantity', (req.body || {}).quantity, 1);
  db.prepare("UPDATE products SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?").run(
    quantity,
    product.id
  );
  res.json(findProduct(product.id));
});
