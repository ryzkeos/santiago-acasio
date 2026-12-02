import { db } from '../db/connection.js';
import { Queue } from '../ds/Queue.js';
import { HttpError } from '../middleware/error.js';
import { str, int } from '../routes/validate.js';

// Node is single-threaded and better-sqlite3 is synchronous, so each handler
// below runs start to finish without interleaving. No locks are needed.
//
// Write order for every queue change: DB transaction first, then the in-memory
// queue. If the DB throws, the queue is never touched.
let onProcess = new Queue();
let claim = new Queue();

const SUMMARY_SQL = `SELECT o.id, o.order_no AS orderNo, o.customer_name AS customerName,
  o.customer_phone AS customerPhone, o.total_cents AS totalCents,
  (SELECT COALESCE(SUM(quantity), 0) FROM order_items WHERE order_id = o.id) AS itemCount,
  o.created_at AS createdAt, o.processed_at AS processedAt
  FROM orders o`;

const summaryOf = (id) => db.prepare(`${SUMMARY_SQL} WHERE o.id = ?`).get(id);

/** Full order for API responses: summary fields plus status and line items. */
export function getOrder(id) {
  const row = db
    .prepare(
      `SELECT o.id, o.order_no AS orderNo, o.status, o.customer_name AS customerName,
              o.customer_phone AS customerPhone, o.customer_email AS customerEmail,
              o.total_cents AS totalCents, o.created_at AS createdAt,
              o.processed_at AS processedAt, o.claimed_at AS claimedAt
       FROM orders o WHERE o.id = ?`
    )
    .get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
  row.items = db
    .prepare(
      `SELECT product_id AS productId, title_snapshot AS title, quantity, unit_price_cents AS unitPriceCents
       FROM order_items WHERE order_id = ? ORDER BY id`
    )
    .all(id);
  return row;
}

/** Empties both queues and refills them from the database (the source of truth). */
export function rebuildQueues() {
  onProcess = Queue.from(
    db.prepare(`${SUMMARY_SQL} WHERE o.status = 'ON_PROCESS' ORDER BY o.created_at, o.id`).all()
  );
  claim = Queue.from(
    db.prepare(`${SUMMARY_SQL} WHERE o.status = 'READY' ORDER BY o.processed_at, o.id`).all()
  );
  console.log(`Rebuilt queues: onProcess=${onProcess.size()}, claim=${claim.size()}`);
}

function validateOrder({ customer, items }) {
  const name = str('customer.name', customer?.name);
  const phone = str('customer.phone', customer?.phone);
  const email = typeof customer?.email === 'string' && customer.email.trim() ? customer.email.trim() : null;
  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'items must be a non-empty array.');
  }
  const merged = new Map();
  for (const item of items) {
    const productId = int('productId', item?.productId, 1);
    const quantity = int('quantity', item?.quantity, 1);
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }
  return { name, phone, email, lines: [...merged] };
}

export function createOrder({ customer, items, clerkId }) {
  const { name, phone, email, lines } = validateOrder({ customer, items });

  const insert = db.transaction(() => {
    const products = lines.map(([productId, quantity]) => {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
      if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', `Product ${productId} not found.`);
      return { product, quantity };
    });

    // Check every line before writing anything: all or nothing.
    const short = products
      .filter(({ product, quantity }) => product.stock < quantity)
      .map(({ product, quantity }) =>
        `${product.title} #${product.issue_number}: requested ${quantity}, available ${product.stock}`);
    if (short.length) throw new HttpError(409, 'INSUFFICIENT_STOCK', short.join('; '));

    const total = products.reduce((sum, { product, quantity }) => sum + product.price_cents * quantity, 0);
    // order_no is unique, so use a placeholder until the id is known.
    const { lastInsertRowid: id } = db
      .prepare(
        `INSERT INTO orders (order_no, customer_name, customer_phone, customer_email, status, total_cents, created_by)
         VALUES ('pending-' || hex(randomblob(6)), ?, ?, ?, 'ON_PROCESS', ?, ?)`
      )
      .run(name, phone, email, total, clerkId);
    db.prepare('UPDATE orders SET order_no = ? WHERE id = ?').run(`ORD-${String(id).padStart(4, '0')}`, id);

    for (const { product, quantity } of products) {
      db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(quantity, product.id);
      db.prepare(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents, title_snapshot)
         VALUES (?, ?, ?, ?, ?)`
      ).run(id, product.id, quantity, product.price_cents, `${product.title} #${product.issue_number}`);
    }
    return id;
  });

  const id = insert();
  onProcess.enqueue(summaryOf(id));
  return { order: getOrder(id), position: onProcess.size() };
}

export function processNext(clerkId) {
  const head = onProcess.peek();
  if (!head) throw new HttpError(409, 'QUEUE_EMPTY', 'There are no orders waiting to be processed.');

  const processedAt = db.transaction(() => {
    const changed = db
      .prepare(
        `UPDATE orders SET status = 'READY', processed_by = ?, processed_at = strftime('%Y-%m-%d %H:%M:%f','now')
         WHERE id = ? AND status = 'ON_PROCESS'`
      )
      .run(clerkId, head.id).changes;
    if (!changed) throw new HttpError(409, 'STATE_CONFLICT', 'Order is no longer waiting to be processed.');
    return db.prepare('SELECT processed_at FROM orders WHERE id = ?').get(head.id).processed_at;
  })();

  onProcess.dequeue();
  claim.enqueue({ ...head, processedAt });
  return getOrder(head.id);
}

export function claimNext(clerkId) {
  const head = claim.peek();
  if (!head) throw new HttpError(409, 'QUEUE_EMPTY', 'There are no orders ready to claim.');

  const sale = db.transaction(() => {
    const changed = db
      .prepare(
        `UPDATE orders SET status = 'CLAIMED', claimed_by = ?, claimed_at = strftime('%Y-%m-%d %H:%M:%f','now')
         WHERE id = ? AND status = 'READY'`
      )
      .run(clerkId, head.id).changes;
    if (!changed) throw new HttpError(409, 'STATE_CONFLICT', 'Order is no longer ready to claim.');
    const { lastInsertRowid } = db
      .prepare('INSERT INTO sales (order_id, total_cents, clerk_id) VALUES (?, ?, ?)')
      .run(head.id, head.totalCents, clerkId);
    return db
      .prepare('SELECT id, order_id AS orderId, total_cents AS totalCents, clerk_id AS clerkId, sold_at AS soldAt FROM sales WHERE id = ?')
      .get(lastInsertRowid);
  })();

  claim.dequeue();
  return { order: getOrder(head.id), sale };
}

const view = (q) => ({ size: q.size(), isEmpty: q.isEmpty(), front: q.peek(), items: q.toArray() });

export function snapshot() {
  return { onProcess: view(onProcess), claim: view(claim) };
}
