/**
 * Undirected weighted graph stored as a hand-built adjacency list:
 * Map<vertexId, Map<neighborId, km>>. V = vertex count, E = undirected edge count.
 */
export class WeightedGraph {
  /** @type {Map<string, Map<string, number>>} */
  adjacency = new Map();

  /** @type {Map<string, object>} vertex metadata (x, y, sellerId, ...) */
  data = new Map();

  /**
   * Adds a vertex with an empty neighbour map.
   * @param {string} id Non-empty unique vertex id.
   * @param {object} [data] Metadata stored with the vertex.
   * @returns {void}
   * @throws {Error} If id is not a non-empty string or already exists.
   * Time: O(1). Space: O(1).
   */
  addVertex(id, data = {}) {
    if (typeof id !== 'string' || id === '') {
      throw new Error('Vertex id must be a non-empty string');
    }
    if (this.adjacency.has(id)) throw new Error(`Vertex already exists: ${id}`);
    this.adjacency.set(id, new Map());
    this.data.set(id, data);
  }

  /**
   * @param {string} id Vertex id.
   * @returns {boolean} True if the vertex exists.
   * Time: O(1). Space: O(1).
   */
  hasVertex(id) {
    return this.adjacency.has(id);
  }

  /**
   * Adds an undirected edge, stored in both adjacency maps.
   * @param {string} a First vertex id.
   * @param {string} b Second vertex id.
   * @param {number} km Weight in km; finite and > 0.
   * @returns {void}
   * @throws {Error} If a vertex is missing, a === b, km is invalid, or the edge exists.
   * Time: O(1) average. Space: O(1).
   */
  addEdge(a, b, km) {
    if (!this.hasVertex(a)) throw new Error(`Unknown vertex: ${a}`);
    if (!this.hasVertex(b)) throw new Error(`Unknown vertex: ${b}`);
    if (a === b) throw new Error(`Self-loop not allowed: ${a}`);
    if (typeof km !== 'number' || !Number.isFinite(km) || km <= 0) {
      throw new Error(`Invalid edge weight: ${km}`);
    }
    if (this.adjacency.get(a).has(b)) throw new Error(`Edge already exists: ${a}-${b}`);
    this.adjacency.get(a).set(b, km);
    this.adjacency.get(b).set(a, km);
  }

  /**
   * @param {string} a First vertex id.
   * @param {string} b Second vertex id.
   * @returns {boolean} True if the edge exists; false if either vertex is missing.
   * Time: O(1). Space: O(1).
   */
  hasEdge(a, b) {
    const neighbors = this.adjacency.get(a);
    return neighbors !== undefined && this.adjacency.has(b) && neighbors.has(b);
  }

  /**
   * @param {string} id Vertex id.
   * @returns {{id: string, km: number}[]} A copy of the neighbours in insertion order.
   * @throws {Error} If the vertex is missing.
   * Time: O(deg v). Space: O(deg v).
   */
  getNeighbors(id) {
    if (!this.hasVertex(id)) throw new Error(`Unknown vertex: ${id}`);
    return [...this.adjacency.get(id)].map(([nid, km]) => ({ id: nid, km }));
  }

  /**
   * Removes a vertex and every incident edge from both sides.
   * @param {string} id Vertex id.
   * @returns {void}
   * @throws {Error} If the vertex is missing.
   * Time: O(deg v). Space: O(1).
   */
  removeVertex(id) {
    if (!this.hasVertex(id)) throw new Error(`Unknown vertex: ${id}`);
    for (const nid of this.adjacency.get(id).keys()) {
      this.adjacency.get(nid).delete(id);
    }
    this.adjacency.delete(id);
    this.data.delete(id);
  }

  /**
   * @returns {object[]} `[{ id, ...data }]` in insertion order.
   * Time: O(V). Space: O(V).
   */
  vertices() {
    return [...this.adjacency.keys()].map((id) => ({ id, ...this.data.get(id) }));
  }

  /**
   * Lists each undirected edge once; `a` is the endpoint inserted first.
   * @returns {{a: string, b: string, km: number}[]}
   * Time: O(V + E). Space: O(E).
   */
  edges() {
    const order = new Map();
    for (const id of this.adjacency.keys()) order.set(id, order.size);
    const result = [];
    for (const [a, neighbors] of this.adjacency) {
      for (const [b, km] of neighbors) {
        if (order.get(a) < order.get(b)) result.push({ a, b, km });
      }
    }
    return result;
  }

  /**
   * @returns {number} Number of vertices.
   * Time: O(1). Space: O(1).
   */
  get vertexCount() {
    return this.adjacency.size;
  }

  /**
   * @returns {number} Number of undirected edges (sum of degrees / 2).
   * Time: O(V). Space: O(1).
   */
  get edgeCount() {
    let degreeSum = 0;
    for (const neighbors of this.adjacency.values()) degreeSum += neighbors.size;
    return degreeSum / 2;
  }

  /**
   * Dijkstra's shortest paths from one source, using linear minimum selection (no heap).
   * Relaxation uses strict `<`, so on equal distances the first-settled predecessor is kept.
   * Selection ties break by insertion order.
   * @param {string} source Source vertex id.
   * @returns {{distances: Map<string, number>, previous: Map<string, string|null>, visitOrder: string[]}}
   *   Unreachable vertices keep distance Infinity and previous null.
   * @throws {Error} If the source vertex is missing.
   * Time: O(V^2 + E): V selections each scanning O(V), plus each edge relaxed at most twice.
   * Space: O(V).
   */
  dijkstra(source) {
    if (!this.hasVertex(source)) throw new Error(`Unknown source vertex: ${source}`);
    const distances = new Map();
    const previous = new Map();
    const unvisited = new Set();
    for (const id of this.adjacency.keys()) {
      distances.set(id, Infinity);
      previous.set(id, null);
      unvisited.add(id);
    }
    distances.set(source, 0);
    const visitOrder = [];

    while (true) {
      let u;
      let best = Infinity;
      for (const id of unvisited) {
        const d = distances.get(id);
        if (u === undefined || d < best) {
          u = id;
          best = d;
        }
      }
      if (u === undefined || best === Infinity) break; // the rest are unreachable
      unvisited.delete(u);
      visitOrder.push(u);
      for (const [v, w] of this.adjacency.get(u)) {
        if (!unvisited.has(v)) continue;
        if (best + w < distances.get(v)) {
          distances.set(v, best + w);
          previous.set(v, u);
        }
      }
    }
    return { distances, previous, visitOrder };
  }

  /**
   * Every simple route (no repeated vertex) from source to target, found by depth-first search with
   * backtracking and sorted shortest first (ties: fewer hops). Only the first `limit` routes are returned;
   * the search also stops after a fixed number of steps so a dense graph cannot hang the server.
   * @param {string} source Source vertex id.
   * @param {string} target Target vertex id.
   * @param {number} [limit] Maximum routes returned.
   * @returns {{path: string[], km: number}[]} [] if the target is unreachable.
   * @throws {Error} If either vertex is missing.
   * Time: O(number of simple paths * V), bounded by STEP_BUDGET. Space: O(V + routes).
   */
  allSimplePaths(source, target, limit = 50) {
    if (!this.hasVertex(source)) throw new Error(`Unknown source vertex: ${source}`);
    if (!this.hasVertex(target)) throw new Error(`Unknown target vertex: ${target}`);
    if (source === target) return [{ path: [source], km: 0 }];

    const STEP_BUDGET = 200000;
    let steps = 0;
    const found = [];
    const path = [source];
    const onPath = new Set(path);
    const walk = (u, km) => {
      for (const [v, w] of this.adjacency.get(u)) {
        if (++steps > STEP_BUDGET) return;
        if (onPath.has(v)) continue;
        path.push(v);
        if (v === target) {
          found.push({ path: [...path], km: km + w });
        } else {
          onPath.add(v);
          walk(v, km + w);
          onPath.delete(v);
        }
        path.pop();
      }
    };
    walk(source, 0);

    found.sort((a, b) => a.km - b.km || a.path.length - b.path.length);
    return found.slice(0, limit);
  }

  /**
   * Rebuilds the path from source to target by walking `previous` backwards.
   * @param {Map<string, string|null>} previous The `previous` map from dijkstra().
   * @param {string} source Source vertex id.
   * @param {string} target Target vertex id.
   * @returns {string[]} Vertex ids from source to target; [] if unreachable.
   * Time: O(V). Space: O(V).
   */
  static reconstructPath(previous, source, target) {
    if (target === source) return [source];
    if (previous.get(target) == null) return [];
    const path = [];
    let current = target;
    let steps = 0;
    while (current != null && steps <= previous.size) {
      path.unshift(current);
      if (current === source) return path;
      current = previous.get(current);
      steps++;
    }
    return []; // loop guard tripped or chain never reached source
  }
}
