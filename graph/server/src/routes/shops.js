import express from 'express';
import { HttpError } from './api.js';
import { normalizeTitle } from '../services/titles.js';

const bad = (message) => new HttpError(400, 'VALIDATION_ERROR', message);
const clean = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');
const REQUIRED = 'Please enter a shop name and location.';

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return next(new HttpError(403, 'FORBIDDEN', 'Only an admin can do this.'));
  next();
}

function shopFields(b, base = {}) {
  const m = { ...base, ...b };
  const name = clean(m.name);
  const street = clean(m.street) || null;
  const lat = Number(m.lat);
  const lon = Number(m.lon);
  if (!name || name.length > 80 || (street && street.length > 80)) throw bad(REQUIRED);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw bad(REQUIRED);
  return { name, street, brand: base.brand ?? null, lat, lon };
}

function cleanComics(list) {
  if (!Array.isArray(list) || list.length > 50) throw bad('Please enter up to 50 comic titles.');
  const seen = new Map();
  for (const t of list) {
    const title = clean(t);
    if (!title || title.length > 80) throw bad('Each comic title needs 1 to 80 characters.');
    seen.set(normalizeTitle(title), title);
  }
  return [...seen];
}

export function createShopsRouter({ db }) {
  const router = express.Router();
  const comicsOf = db.prepare('SELECT title FROM shop_comics WHERE shop_id = ? ORDER BY title');
  const rowOf = db.prepare('SELECT id, name, street, brand, lat, lon FROM shops WHERE id = ?');
  const shopOf = (id) => {
    const row = rowOf.get(id);
    return row && { ...row, comics: comicsOf.all(id).map((c) => c.title) };
  };
  const existing = (req) => {
    const shop = shopOf(Number(req.params.id));
    if (!shop) throw new HttpError(404, 'NOT_FOUND', 'Shop not found.');
    return shop;
  };
  const putComics = (id, pairs) => {
    db.prepare('DELETE FROM shop_comics WHERE shop_id = ?').run(id);
    const add = db.prepare('INSERT INTO shop_comics (shop_id, title, title_key) VALUES (?, ?, ?)');
    for (const [key, title] of pairs) add.run(id, title, key);
  };

  router.get('/shops', (req, res) => {
    const shops = db.prepare('SELECT id FROM shops ORDER BY id').all().map(({ id }) => shopOf(id));
    res.json({ shops });
  });

  router.post('/shops', adminOnly, (req, res) => {
    const f = shopFields(req.body ?? {});
    const pairs = req.body?.comics === undefined ? [] : cleanComics(req.body.comics);
    const id = db.transaction(() => {
      const newId = db.prepare('INSERT INTO shops (name, street, brand, lat, lon) VALUES (?, ?, ?, ?, ?)')
        .run(f.name, f.street, f.brand, f.lat, f.lon).lastInsertRowid;
      putComics(newId, pairs);
      return newId;
    })();
    res.status(201).json({ shop: shopOf(id) });
  });

  router.patch('/shops/:id', adminOnly, (req, res) => {
    const base = existing(req);
    const f = shopFields(req.body ?? {}, base);
    db.prepare('UPDATE shops SET name = ?, street = ?, lat = ?, lon = ? WHERE id = ?').run(f.name, f.street, f.lat, f.lon, base.id);
    res.json({ shop: shopOf(base.id) });
  });

  router.put('/shops/:id/comics', adminOnly, (req, res) => {
    const base = existing(req);
    const pairs = cleanComics(req.body?.comics);
    db.transaction(() => putComics(base.id, pairs))();
    res.json({ shop: shopOf(base.id) });
  });

  router.delete('/shops/:id', adminOnly, (req, res) => {
    const base = existing(req);
    db.prepare('DELETE FROM shops WHERE id = ?').run(base.id);
    res.json({ ok: true });
  });

  router.get('/navigations', (req, res) => {
    const navigations = db.prepare(
      `SELECT n.shop_id AS shopId, s.name, n.km FROM navigations n JOIN shops s ON s.id = n.shop_id
       WHERE n.user_id = ? ORDER BY n.created_at DESC, n.id DESC`,
    ).all(req.user.id);
    res.json({ navigations });
  });

  router.post('/navigations', (req, res) => {
    const shopId = Number(req.body?.shopId);
    const km = Number(req.body?.km);
    if (!Number.isInteger(shopId) || !Number.isFinite(km) || km <= 0 || km > 1000) throw bad('Please select a shop first.');
    if (!rowOf.get(shopId)) throw new HttpError(404, 'NOT_FOUND', 'Shop not found.');
    db.prepare(
      `INSERT INTO navigations (user_id, shop_id, km) VALUES (?, ?, ?)
       ON CONFLICT (user_id, shop_id) DO UPDATE SET km = excluded.km, created_at = datetime('now')`,
    ).run(req.user.id, shopId, km);
    res.status(201).json({ ok: true });
  });

  return router;
}
