import { BUYER_VERTEX_ID, K_NEAREST, MAX_ROUTES } from '../config.js';
import { WeightedGraph } from '../graph/WeightedGraph.js';
import { kNearest, edgeWeightKm } from '../graph/geometry.js';
import { normalizeTitle } from './titles.js';

const round1 = (d) => Math.round(d * 10) / 10;

/**
 * Serializes the graph for the map. Includes YOU (and its temporary edges) if present.
 * @param {WeightedGraph} graph
 * @param {Set<number>} [matchingIds] Seller ids that match the search.
 * @returns {{vertices: object[], edges: object[]}}
 * Time: O(V + E). Space: O(V + E).
 */
export function toSnapshot(graph, matchingIds = new Set()) {
  const vertices = graph.vertices().map((v) => {
    if (v.id === BUYER_VERTEX_ID) return { id: v.id, x: v.x, y: v.y, kind: 'buyer', matching: false };
    return {
      id: v.id,
      x: v.x,
      y: v.y,
      kind: 'seller',
      sellerId: v.sellerId,
      businessName: v.businessName,
      matching: matchingIds.has(v.sellerId),
    };
  });
  const edges = graph.edges().map((e) => ({
    a: e.a,
    b: e.b,
    km: e.km,
    temporary: e.a === BUYER_VERTEX_ID || e.b === BUYER_VERTEX_ID,
  }));
  return { vertices, edges };
}

/**
 * Every route to one seller as the API returns it: shortest first, only the first marked recommended.
 * The Dijkstra path is moved to the front when another route ties with it, so "recommended" always
 * matches the row's own path.
 */
function toRoutes(found, bestPath) {
  const routes = found.map((r) => ({ path: r.path, distanceKm: round1(r.km), recommended: false }));
  const i = routes.findIndex((r) => r.path.join('>') === bestPath.join('>'));
  if (i > 0 && routes[i].distanceKm === routes[0].distanceKm) routes.unshift(...routes.splice(i, 1));
  if (routes.length > 0) routes[0].recommended = true;
  return routes;
}

function row(seller, matches, distance, path, routes = []) {
  const reachable = Number.isFinite(distance);
  return {
    sellerId: seller.id,
    label: `S${seller.id}`,
    businessName: seller.businessName,
    sellerName: seller.name,
    contact: seller.contact,
    address: seller.address,
    matches,
    distanceKm: reachable ? round1(distance) : null,
    path: reachable ? path : [],
    routes,
    reachable,
    _d: distance,
  };
}

/**
 * The Find workflow: match listings, add a temporary YOU vertex, run Dijkstra once,
 * rank sellers by graph distance. YOU is always removed in `finally`.
 * @param {{graph: WeightedGraph, sellers: object[], buyer: {lookingFor1:string, lookingFor2?:string|null, x:number, y:number}}} args
 * @returns {object} The search response.
 * Time: O(S*L) matching + O(V^2 + E) Dijkstra + O(R log R) sorting.
 */
export function search({ graph, sellers, buyer }) {
  const titles = [...new Set([buyer.lookingFor1, buyer.lookingFor2].filter(Boolean).map(normalizeTitle))];
  const titleSet = new Set(titles);

  const matching = [];
  for (const s of sellers) {
    const matches = s.listings.filter((l) => titleSet.has(normalizeTitle(l.title))).map((l) => ({ title: l.title, price: l.price }));
    if (matches.length > 0) matching.push({ seller: s, matches });
  }

  if (matching.length === 0) {
    return { status: 'NO_MATCH', message: 'No seller has this comic.', titles, results: [], unreachable: [], nearest: null, dijkstra: null, graph: null };
  }

  const { x, y } = buyer;
  let run;
  let snapshot;
  const routesBySeller = new Map();
  try {
    graph.addVertex(BUYER_VERTEX_ID, { x, y, kind: 'buyer' });
    const candidates = sellers.filter((s) => s.autoConnect).map((s) => ({ id: s.id, x: s.x, y: s.y }));
    for (const c of kNearest({ x, y }, candidates, K_NEAREST)) {
      graph.addEdge(BUYER_VERTEX_ID, `S${c.id}`, edgeWeightKm({ x, y }, c));
    }
    run = graph.dijkstra(BUYER_VERTEX_ID);
    snapshot = toSnapshot(graph, new Set(matching.map((m) => m.seller.id)));
    for (const { seller } of matching) {
      routesBySeller.set(seller.id, graph.allSimplePaths(BUYER_VERTEX_ID, `S${seller.id}`, MAX_ROUTES));
    }
  } finally {
    if (graph.hasVertex(BUYER_VERTEX_ID)) graph.removeVertex(BUYER_VERTEX_ID);
  }

  const reachable = [];
  const unreachable = [];
  for (const { seller, matches } of matching) {
    const vid = `S${seller.id}`;
    const d = run.distances.get(vid);
    if (Number.isFinite(d)) {
      const best = WeightedGraph.reconstructPath(run.previous, BUYER_VERTEX_ID, vid);
      reachable.push(row(seller, matches, d, best, toRoutes(routesBySeller.get(seller.id), best)));
    } else {
      unreachable.push(row(seller, matches, d, []));
    }
  }
  reachable.sort((a, b) => a._d - b._d || a.sellerId - b.sellerId);
  unreachable.sort((a, b) => a.sellerId - b.sellerId);
  for (const r of [...reachable, ...unreachable]) delete r._d;

  const first = reachable[0] ?? null;
  const nearest = first ? { sellerId: first.sellerId, label: first.label, distanceKm: first.distanceKm, path: first.path } : null;

  let status = 'NO_ROUTE';
  let message = 'No available route to the matching seller.';
  if (first) {
    status = 'OK';
    message = `Found ${reachable.length} seller(s). Nearest: ${first.label} ${first.businessName}, ${first.distanceKm.toFixed(1)} km.`;
    if (unreachable.length > 0) message += ` ${unreachable.length} matching seller(s) have no route.`;
  }

  const distances = {};
  const previous = {};
  for (const [id, d] of run.distances) distances[id] = Number.isFinite(d) ? round1(d) : null;
  for (const [id, p] of run.previous) previous[id] = p;

  return {
    status,
    message,
    titles,
    results: reachable,
    unreachable,
    nearest,
    dijkstra: { source: BUYER_VERTEX_ID, visitOrder: run.visitOrder, distances, previous },
    graph: snapshot,
  };
}
