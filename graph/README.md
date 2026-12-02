# Comic Book Finder

Comic Book Finder connects buyers who want a comic with sellers who have it. Sellers save their store, comics, and prices, and pin their store on a map. A buyer enters up to two comic titles and pins their location. The server lists the sellers that carry a requested comic, sorted by **shortest-path distance through a weighted graph** (Dijkstra's algorithm), and the map highlights the route to the nearest seller in red.

> **Prototype note:** the graph is drawn over a static map image. Distances are graph weights in kilometres, not real road distances.

This is a DSA school project demonstrated on a desktop browser. Everyone creates an account (name, contact no., optional business name, username, password) and signs in before using the app. One account type covers both roles: a signed-in user can find comics and can also list one store. The sign-in gate is enforced by the API (every `/api` route except `/api/health` and `/api/auth/*` returns 401 without a session), not just by the UI.

Passwords are hashed with scrypt, sessions are stored in SQLite and sent as an HttpOnly cookie that lasts 7 days. An existing database gains the account columns automatically on startup; `npm run seed` also deletes all accounts.

## Requirements

- Node.js 20 or newer

## Setup

```bash
npm install
npm run seed     # DESTRUCTIVE: drops all tables and loads demo data (S1-S8). Run it by hand only.
npm run dev      # http://localhost:3000 (Express + Vite middleware, hot reload)
```

| Command | What it does |
|---------|--------------|
| `npm run seed` | **Destructive.** Drops all tables, recreates the schema, inserts demo data. Refuses to run without `--reset` (the script passes it). Restart the server afterwards. |
| `npm run dev` | Starts one server on :3000 with `/api` and the React client. |
| `npm run test` | Runs all server tests once (Vitest). |
| `npm run build` | Builds the client to `client/dist`. |
| `npm start` | Serves `client/dist` and `/api` from Express (production check). |

On startup the server creates missing tables but never seeds. If there are no sellers it logs `Database is empty. Run "npm run seed" to load demo data.`

## Map

The map is a live, zoomable OpenStreetMap (Leaflet) of about 10 km × 6 km around Cubao, QC. The graph is drawn on top and follows the map as you pan and zoom. Map tiles come from `tile.openstreetmap.org`, so the demo needs an internet connection for the live tiles. `client/public/map.png` (a static export of the same area) sits underneath as an offline fallback, so shops, routes and pinning still work without a connection, just on the flat image.

Graph vertices and pins are stored in map units (100 units = 1 km). The seeded shops are on a 1000 × 600 grid. `client/src/services/geo.js` converts units to real coordinates, with (0, 0) at the north-west corner of the box West 121.006, East 121.098, South 14.593, North 14.647. A pin can be placed anywhere on the map: far outside that box the units just become large (or negative) numbers, the server only refuses non-integers or values beyond ±10,000,000 units, and distances stay graph weights (a straight line scaled to km), so they drift from real distances the further you are from Cubao. Databases created before this change had `CHECK` limits on x and y; they are rebuilt without those limits, keeping all rows, the first time the server opens them.

## How it works

```text
SQLite Database (data/comics.db)
      |
      v
Rebuild Weighted Adjacency List  (server start; after any failed sync)
      |
      v
Buyer Requests a Comic  (POST /api/search)
      |
      v
Validate input + Match Seller Listings  (case-insensitive exact, OR)
      |            \
      |             no match --> "No seller has this comic."
      v
Add temporary YOU vertex + k=2 nearest edges
      |
      v
Dijkstra's Algorithm  (linear min selection, single run from YOU)
      |
      v
Snapshot graph (incl. YOU)  -->  finally: removeVertex(YOU)
      |
      v
Reconstruct Shortest Paths  (previous map)
      |
      v
Sort Results by Distance  (unreachable last)
      |
      v
Express API Response  { results, unreachable, nearest, dijkstra, graph }
      |
      v
React Results Table + Available Routes + Map (red selected route)
```

Ranking comes from the graph only, never from straight-line distance, SQL sorting, or the frontend. The frontend renders what the API returns.

## Graph representation

`server/src/graph/WeightedGraph.js` is a hand-built adjacency list:

```text
Map<vertexId, Map<neighborId, km>>
```

- Undirected: every edge is stored in both neighbour maps with the same weight.
- Weights are finite and strictly greater than 0. Self-loops and duplicate edges throw.
- Vertex ids are `S<sellerId>` (`S1`, `S2`, ...) and the reserved temporary `YOU`.

Excerpt from the seed data:

```text
S1 → { S5: 2.6, S6: 4.8 }
S7 → { S4: 1.7, S5: 2.3, S6: 2.7 }
S8 → { }            // inside Camp Aguinaldo: no public road, unreachable on purpose
```

**Edges.** Seed routes are hand-weighted. A new seller auto-connects to its 2 nearest eligible sellers (Euclidean distance, ties by lower id) with weight `max(0.1, round(units / 100, 1))`, where 100 map units = 1 km. S8 "Barracks Back Issues" (inside Camp Aguinaldo) is seeded with `auto_connect = 0`, so it is never a candidate and stays unreachable. The temporary `YOU` vertex uses the same rule.

## Dijkstra's algorithm

Hand-written with **linear minimum selection** (no heap):

```text
if !hasVertex(source) throw Error
distances = Map(every vertex -> Infinity); distances[source] = 0
previous  = Map(every vertex -> null)
unvisited = Set(all vertex ids, insertion order)
visitOrder = []
loop:
  u = vertex in unvisited with smallest distance; on a tie, keep the first in iteration order
  if u is undefined or distances[u] === Infinity: break   // the rest are unreachable
  unvisited.delete(u); visitOrder.push(u)
  for each (v, w) in adjacency[u] where v in unvisited:
    if distances[u] + w < distances[v]:                   // strict <: the first-found predecessor wins ties
      distances[v] = distances[u] + w; previous[v] = u
return { distances, previous, visitOrder }
```

- **Why once from `YOU`:** one run gives the distance to every seller, so ranking all matching sellers needs a single pass.
- **Paths:** `previous` maps each vertex to the vertex it was reached from. `reconstructPath` walks from the target back to the source and reverses it. Unreachable vertices have distance `Infinity` (sent as `null`) and an empty path.
- **Tie rule:** relaxation uses strict `<`, so the first-settled predecessor is kept. Selection ties break by insertion order (sellers by id, `YOU` last), so results are deterministic. Result ties are broken by seller id.
- **Why `YOU` is removed in `finally`:** the in-memory graph must always mirror the database. `YOU` exists only inside one search call, and `finally` removes it even if something throws.
- **Paths may pass through any seller**, matching or not.

**Worked examples** (seed data, buyer pinned in Pedro Cruz, San Juan at (230, 320)):

- You → S4 → S7 = 2.4 + 1.7 = **4.1 km**, the nearest result, drawn in red.
- Indirect route: the direct road S4–S6 winds around Wack Wack and is 4.6 km, but S4 → S7 → S6 = 1.7 + 2.7 = **4.4 km**, so Dijkstra picks the indirect path.

## Big-O

V = vertices, E = edges, L = listings scanned for matching, R = result rows.

| Operation | Time | Space |
|-----------|------|-------|
| addVertex | O(1) | O(1) |
| addEdge / hasEdge | O(1) average | O(1) |
| getNeighbors | O(deg v) | O(deg v) |
| removeVertex | O(deg v) | O(1) |
| edges() | O(V + E) | O(E) |
| dijkstra (linear selection) | O(V² + E) | O(V) |
| reconstructPath | O(V) | O(V) |
| kNearest | O(V log V) | O(V) |
| Full search (match listings L + temp vertex + Dijkstra + sort R results) | O(L + V log V + V² + E + R log R) | O(V + E) |
| Rebuild graph from SQLite | O(V + E) | O(V + E) |

A binary-heap priority queue would give O((V + E) log V). It was not used, to keep the MVP simple and readable.

## Database

SQLite via `better-sqlite3`, file `data/comics.db`.

| Table | Purpose |
|-------|---------|
| `sellers` | Store details, pin (x, y), unique normalized business name, `auto_connect` flag |
| `listings` | Comic title + price per seller (1-5, unique per seller after normalization) |
| `edges` | Weighted undirected routes between sellers (`a_id < b_id`) |
| `buyers` | Saved buyer details and pin (buyers are not graph vertices) |
| `saved_results` | Saved buyer/seller match with matched titles, distance, and path (JSON) |

**Consistency rule:** validate, then write SQLite in one transaction (seller + listings + auto edges), then update the in-memory graph. If the graph update throws, rebuild the graph from SQLite. If the rebuild fails, graph endpoints return `503 GRAPH_UNAVAILABLE` until a rebuild succeeds. The graph is also rebuilt from SQLite on every server start.

## API

Base path `/api`, JSON in and out. Errors use `{ "error": { "code", "message" } }`.

| Method | Path | Request body | Success | Errors |
|--------|------|--------------|---------|--------|
| GET | `/api/health` | — | 200 `{ ok: true }` | — |
| GET | `/api/graph` | — | 200 `{ graph: { vertices, edges } }` | 503 |
| GET | `/api/sellers` | — | 200 `{ sellers: [...] }` | — |
| POST | `/api/sellers` | `{ name, contact, address, businessName, x, y, listings: [{ title, price }] }` | 201 `{ seller, edges }` | 400, 409 `DUPLICATE_SELLER`, 409 `LOCATION_OVERLAP`, 503 |
| POST | `/api/buyers` | `{ name, contact, businessName?, lookingFor1, lookingFor2?, x, y }` | 201 `{ buyer }` | 400, 409 `LOCATION_OVERLAP` |
| POST | `/api/search` | same as POST /api/buyers (not persisted) | 200 search response (`status`: `OK`, `NO_MATCH`, `NO_ROUTE`) | 400, 409 `LOCATION_OVERLAP`, 503 |
| POST | `/api/results` | `{ buyerId, sellerId, path? }` | 201 `{ savedResult }` | 400, 404, 409 `NOT_A_MATCH`, 409 `NO_ROUTE`, 409 `INVALID_ROUTE`, 503 |

`POST /api/results` re-runs the search for the saved buyer and saves only if the seller is a reachable match. Each reachable row of a search response has `routes`: every simple route from the buyer to that seller (`WeightedGraph.allSimplePaths`, at most 50), shortest first, with only the first marked `recommended`. `path` picks one of them; omit it to save the recommended route, and a path that is not one of the routes is rejected with `INVALID_ROUTE`.

## Tests

```bash
npm run test
```

Vitest, server side only, in `server/tests/`:

- `graph.test.js`, `geometry.test.js`: graph invariants, Dijkstra distances/paths/ties, unreachable vertices, k-nearest, edge weights.
- `auth.test.js`: password hashing, sessions, sign-up/in/out, the 401 gate.
- `db.test.js`: schema, non-destructive open, seed, repository functions, graph rebuild from SQLite.
- `discovery.test.js`: matching (case-insensitive, OR), ordering, unreachable rows, temporary `YOU` cleanup.
- `api.test.js`: every endpoint, validation, error codes, duplicate and overlap handling.

## Demo script (classroom, ~5 minutes)

1. Run `npm run seed`, then `npm run dev`, and open http://localhost:3000. Point out S1–S8 on their real streets (hover a shop for its name), the km labels on the roads, and S8 inside Camp Aguinaldo, a gated military camp with no public road, so it has no route.
2. **Register a seller:** Maria Santos, 0917 555 0142, 12 Maria Clara St, Sta. Mesa Heights, QC, "Kapow Corner II", comic "Watchmen #1" at ₱550. Click Pin location, click Maria Clara St in the top-left corner (about x 110, y 40), then Save seller. S9 appears with 2 new roads, to S3 (2.4 km) and S2 (3.0 km).
3. Show the duplicate check: save "kapow corner ii" again → "Seller already exists."
4. **Buyer:** Juan Dela Cruz, 0918 222 3344. Looking For 1 = `batman #1` (lowercase on purpose), Looking For 2 = `Saga #1`.
5. Pin the buyer in Pedro Cruz, San Juan (about x 230, y 320), left of S2 and S4.
6. Click **Find**.
7. Results are sorted by road distance: S7 Longbox Lane 4.1 km, S5 Northside Variants 4.2 km, S6 Speech Bubble Co. 6.8 km, and S8 Barracks Back Issues marked Unreachable. S9 does not list either title, so it is excluded.
8. Point to `WeightedGraph.js` (`Map<id, Map<neighbor, km>>`), the linear-selection loop in `dijkstra()`, and `allSimplePaths()` behind the Available Routes list. The API response still carries the `dijkstra` visit order and dist/prev tables, but the UI no longer shows them.
9. Show an indirect route: S6's path is You → S4 → S7 → S6. The direct S4–S6 road winds around Wack Wack and is 4.6 km, but S4 → S7 → S6 is only 4.4 km.
10. The nearest route You → S4 → S7 is red and passes through the intermediate seller S4, which doesn't stock either comic.
11. Select a row → **Save result** → "Result saved."
12. Search for `Akira #1` → "No seller has this comic."

## Limitations / out of scope

Authentication, roles, and admin screens. Editing or deleting buyers and sellers. A saved-results viewer. Step-by-step or animated Dijkstra. BFS, DFS, `hasPath`, and connected components. Partial or fuzzy title matching. Live or tiled maps and map libraries (one static map image is used), geocoding, external routing or comic APIs. Payments, checkout, reviews, chat, real-time updates, and polling. Mobile layouts beyond not breaking. Security hardening beyond basic validation.

Distances come from the simulated graph and are not real road distances.
