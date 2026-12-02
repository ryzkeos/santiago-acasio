import { WeightedGraph } from '../graph/WeightedGraph.js';
import { listSellers, listEdges } from '../db/repo.js';

/**
 * Builds a fresh graph mirroring the sellers and edges tables.
 * @param {import('better-sqlite3').Database} db
 * @returns {WeightedGraph}
 * Time: O(V + E) plus the DB reads.
 */
export function buildGraphFromDb(db) {
  const graph = new WeightedGraph();
  for (const s of listSellers(db)) {
    graph.addVertex(`S${s.id}`, {
      sellerId: s.id,
      x: s.x,
      y: s.y,
      businessName: s.businessName,
      autoConnect: s.autoConnect,
    });
  }
  for (const e of listEdges(db)) graph.addEdge(`S${e.aId}`, `S${e.bId}`, e.km);
  return graph;
}

/**
 * Owns the in-memory graph and keeps it in sync after writes.
 * @param {import('better-sqlite3').Database} db
 */
export function createGraphStore(db) {
  const store = {
    graph: new WeightedGraph(),
    ready: false,
    /** Replaces the graph from SQLite; on failure logs and marks the store not ready. */
    rebuild() {
      try {
        store.graph = buildGraphFromDb(db);
        store.ready = true;
      } catch (err) {
        console.error('Graph rebuild failed:', err);
        store.ready = false;
      }
    },
    /**
     * Mirrors a committed seller insert into the graph; rebuilds from SQLite if that fails.
     * @param {{id:number,x:number,y:number,businessName:string,autoConnect?:boolean}} seller
     * @param {{aId:number,bId:number,km:number}[]} edgeRows
     */
    addSeller(seller, edgeRows) {
      try {
        store.graph.addVertex(`S${seller.id}`, {
          sellerId: seller.id,
          x: seller.x,
          y: seller.y,
          businessName: seller.businessName,
          autoConnect: seller.autoConnect !== false,
        });
        for (const e of edgeRows) store.graph.addEdge(`S${e.aId}`, `S${e.bId}`, e.km);
      } catch (err) {
        console.error(err);
        store.rebuild();
      }
    },
    /** Rebuilds if needed; throws GRAPH_UNAVAILABLE if the graph still cannot be built. */
    ensureReady() {
      if (!store.ready) store.rebuild();
      if (!store.ready) {
        const err = new Error('Graph unavailable.');
        err.code = 'GRAPH_UNAVAILABLE';
        throw err;
      }
    },
  };
  return store;
}
