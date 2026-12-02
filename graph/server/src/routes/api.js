import express from 'express';
import { K_NEAREST } from '../config.js';
import { isOverlapping, kNearest, edgeWeightKm } from '../graph/geometry.js';
import {
  listSellers,
  getSeller,
  getBuyer,
  findSellerByBusinessKey,
  insertSellerWithListingsAndEdges,
  insertBuyer,
  insertSavedResult,
} from '../db/repo.js';
import { validateBuyer, validateSeller } from '../services/validation.js';
import { search, toSnapshot } from '../services/discovery.js';

const GENERIC = 'Something went wrong. Please try again.';
const OVERLAP = 'Location overlaps an existing location.';

/** An error that maps directly to an API error response. */
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Express error middleware: every error becomes `{ error: { code, message } }`. */
export function apiErrorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  if (err?.code === 'GRAPH_UNAVAILABLE') {
    return res.status(503).json({ error: { code: 'GRAPH_UNAVAILABLE', message: GENERIC } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Please fill in all required fields.' } });
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: GENERIC } });
}

const validation = (message) => new HttpError(400, 'VALIDATION_ERROR', message);
const overlap = () => new HttpError(409, 'LOCATION_OVERLAP', OVERLAP);
const duplicate = () => new HttpError(409, 'DUPLICATE_SELLER', 'Seller already exists.');

/**
 * @param {{db: import('better-sqlite3').Database, graphStore: object}} deps
 * @returns {import('express').Router}
 */
export function createApiRouter({ db, graphStore }) {
  const router = express.Router();

  router.get('/graph', (req, res) => {
    graphStore.ensureReady();
    res.json({ graph: toSnapshot(graphStore.graph) });
  });

  router.get('/sellers', (req, res) => {
    const sellers = listSellers(db).map((s) => ({
      id: s.id,
      label: `S${s.id}`,
      name: s.name,
      contact: s.contact,
      address: s.address,
      businessName: s.businessName,
      x: s.x,
      y: s.y,
      listings: s.listings,
    }));
    res.json({ sellers });
  });

  router.post('/sellers', (req, res) => {
    const v = validateSeller(req.body);
    if (!v.ok) throw validation(v.message);
    const seller = v.value;

    const sellers = listSellers(db);
    if (isOverlapping(seller, sellers)) throw overlap();
    if (findSellerByBusinessKey(db, seller.businessKey)) throw duplicate();

    graphStore.ensureReady();
    const candidates = sellers.filter((s) => s.autoConnect).map((s) => ({ id: s.id, x: s.x, y: s.y }));
    const edgeInputs = kNearest(seller, candidates, K_NEAREST).map((c) => ({ otherId: c.id, km: edgeWeightKm(seller, c) }));

    let id;
    try {
      id = insertSellerWithListingsAndEdges(db, seller, seller.listings, edgeInputs);
    } catch (err) {
      if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') throw duplicate();
      throw err;
    }

    const edgeRows = edgeInputs.map((e) => ({ aId: Math.min(id, e.otherId), bId: Math.max(id, e.otherId), km: e.km }));
    graphStore.addSeller({ id, x: seller.x, y: seller.y, businessName: seller.businessName, autoConnect: true }, edgeRows);

    res.status(201).json({
      seller: {
        id,
        label: `S${id}`,
        businessName: seller.businessName,
        x: seller.x,
        y: seller.y,
        listings: seller.listings.map((l) => ({ title: l.title, price: l.price })),
      },
      edges: edgeInputs.map((e) => ({ a: `S${id}`, b: `S${e.otherId}`, km: e.km })),
    });
  });

  router.post('/buyers', (req, res) => {
    const v = validateBuyer(req.body);
    if (!v.ok) throw validation(v.message);
    if (isOverlapping(v.value, listSellers(db))) throw overlap();
    const id = insertBuyer(db, v.value);
    res.status(201).json({ buyer: { id, ...v.value } });
  });

  router.post('/search', (req, res) => {
    const v = validateBuyer(req.body);
    if (!v.ok) throw validation(v.message);
    const sellers = listSellers(db);
    if (isOverlapping(v.value, sellers)) throw overlap();
    graphStore.ensureReady();
    res.json(search({ graph: graphStore.graph, sellers, buyer: v.value }));
  });

  router.post('/results', (req, res) => {
    const { buyerId, sellerId } = req.body ?? {};
    if (!Number.isInteger(buyerId) || !Number.isInteger(sellerId)) {
      throw validation('Please fill in all required fields.');
    }
    const buyer = getBuyer(db, buyerId);
    if (!buyer) throw new HttpError(404, 'NOT_FOUND', 'Buyer not found.');
    if (!getSeller(db, sellerId)) throw new HttpError(404, 'NOT_FOUND', 'Seller not found.');

    graphStore.ensureReady();
    const out = search({ graph: graphStore.graph, sellers: listSellers(db), buyer });
    if (out.unreachable.some((r) => r.sellerId === sellerId)) {
      throw new HttpError(409, 'NO_ROUTE', 'No available route to the matching seller.');
    }
    const hit = out.results.find((r) => r.sellerId === sellerId);
    if (!hit) throw new HttpError(409, 'NOT_A_MATCH', 'No seller has this comic.');

    const matchedTitles = hit.matches.map((m) => m.title);
    const id = insertSavedResult(db, { buyerId, sellerId, matchedTitles, distanceKm: hit.distanceKm, path: hit.path });
    res.status(201).json({ savedResult: { id, buyerId, sellerId, matchedTitles, distanceKm: hit.distanceKm, path: hit.path } });
  });

  return router;
}
