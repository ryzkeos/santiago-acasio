# Character Pathway

## What it is

Map how comic characters are connected within teams such as the X-Men, Avengers, and Justice League. Browse character profiles or create a shared group to record your own connections. The project demonstrates how a general rooted tree and recursive depth-first search drive a working application.

**Status** All features through M6 are implemented.

## Features

- Switch between groups with shareable `?group=` links, or create a group with six to twenty starter characters.
- Search for an exact name or choose a ranked live suggestion with its root path.
- Read a character’s relationship to their parent, first appearance, and bio.
- Highlight a character’s root path or choose any root-to-leaf path from Summary.
- Compare two characters to see their lowest common ancestor, route, and step count.
- Add, rename, edit, and delete characters with validation and deletion confirmation.
- Browse without an account. Users can suggest characters, and an admin approves or rejects each one. Only admins edit, delete, or create groups.
- Open **How it works** to see the server’s traversal results and the cost of each algorithm.

## Requirements and setup

Use Node.js 20 or later and npm. Run these commands from the repository root.

```sh
npm install
npm run seed
npm run dev
```

Open [the development app](http://localhost:5173). Seeded accounts: admin `admin@local.com` / `admin777` (John Ruenz) and user `demo` / `demo123`. You can also sign up in the app. The default view opens the first group alphabetically. Open [the X-Men demo](http://localhost:5173/?group=1) to follow the demo script.

`npm run seed` keeps existing data and makes sure the admin exists. `npm run seed:info` prints accounts, pending approvals and each tree up to 7 levels. `npm run seed:reset` resets the selected database, including its accounts, sessions, and edits. Use a disposable `DB_PATH` for a fresh demo when you have local data to keep. SQLite defaults to `data/pathway.db`. Startup seeds a completely empty database.

```sh
npm run test
npm run build
npm start
```

`npm start` serves the built client and the API at [port 3001](http://localhost:3001). Set `PORT` to override the API port. If a restricted Windows environment blocks the default config loader, run `npm run test -- --configLoader native` and `npm run build -- --configLoader native`. For development in that environment, run `npm run server` and `npm run client -- --configLoader native` in separate terminals.

## Rules users will notice

- A group always has at least seven nodes, counting the group itself.
- Only characters with no children can be deleted. The group root is protected.
- Character names are unique within each group. Group names are unique across the application. Matching ignores case and extra whitespace.
- A character keeps its original parent when edited. Rename a root to rename its group.

## The tree

Each group has one general rooted tree. Children are stored in insertion order and can have any number of children of their own. The tree has no parent pointers or binary search ordering.

```text
TreeNode { id, name, normalizedName, children[] }

X-Men
├── Professor X
│   ├── Cyclops
│   │   └── Cable
│   │       └── Hope Summers
│   └── Jean Grey
├── Wolverine
│   └── X-23
└── Storm
```

SQLite stores one row per node with a `group_id` and `parent_id`. At startup, `CharacterTree.fromRows` creates the nodes, links parents and children in ascending ID order, and validates one root, same-group parent links, reachability, unique names, and the minimum size. SQLite is the persistent source for the tree and profiles. Character traversal runs on the in-memory tree, and the client lays out the API’s serialized tree.

## Algorithms

### Search and paths

`search` visits the current node first and then visits each child in order. It records the real visit order and stops on an exact normalized match.

```text
search(node, target):
    record visit(node)
    if node.normalizedName == target: return node
    for child in node.children:
        if search(child, target) finds a match: return that match
    return null
```

`findPath` keeps the current root-to-node path on a stack. Failed branches pop their nodes before the traversal continues.

```text
findPath(node, target):
    push node onto path and record visit(node)
    if node.normalizedName == target: return true
    for child in node.children:
        if findPath(child, target): return true
    pop path
    return false
```

`getAllPaths` walks every branch and saves a copy of the stack at each leaf. `countNodes` adds one for the current node to the counts of its children.

```text
getAllPaths(node):
    push node
    if node has no children: save a copy of the path
    for child in node.children: getAllPaths(child)
    pop path

countNodes(node):
    return 1 + sum(countNodes(child) for child in node.children)
```

### Add, rename, and delete

The server plans each mutation against the in-memory tree, writes the change in a SQLite transaction, and applies the committed change to memory. Add checks the name and parent with DFS. Rename checks target and name availability. Delete finds the target and its parent through backtracking, then checks the root, leaf, and minimum-size rules.

```text
plan = validate the requested operation against the tree
saved = commit the planned write in SQLite
apply plan and saved IDs to the in-memory tree
if persistence or apply fails: reload the group from SQLite
```

### Suggestions and relationships

`suggest` visits the entire tree. It copies the active path for each match, ranks the matches in three buckets, and preserves DFS order within each bucket.

```text
visit each node in pre-order while maintaining a path stack
if its name contains the query:
    save its reference and a path copy in the first matching rank
    ranks: name prefix, word prefix, substring
combine the buckets and return the first eight matches with the full count
```

`relate` finds two root paths and compares their IDs from the root. The last ID in their common prefix is the lowest common ancestor.

```text
A, B = two backtracking DFS root paths
i = length of longest common prefix by node ID
ancestor = A[i - 1]
route = reverse(A[i - 1:]) followed by B[i:]
distance = length(A) - i + length(B) - i
```

### Starter groups and SVG placement

`buildGroup` creates a temporary root and adds each non-blank row in order. Only the root and previously added characters can be selected as parents. The service persists the whole tree in one transaction and rebuilds it from the saved IDs before publishing it to the forest.

```text
validate group name and starter row count
tree = new tree with a temporary root
for row in form order: tree.addNode(row.name, row.parentName, temporaryId)
persist root and children in pre-order and rebuild with saved IDs
```

`layoutTree` places children first. Leaves occupy rows 90 px apart. Each parent is vertically centered between its first and last child, and depth columns are 160 px apart. The SVG draws cubic curves between those coordinates.

```text
place(node, depth):
    children = place each child at depth + 1
    x = 70 + 160 * depth
    y = next leaf row if no children, else midpoint of first and last child
    emit node and edges to its children
```

## Big-O

`N` is the number of nodes in one group, `H` its height, `L` its leaves, `P` the total references across the `L` returned paths, and `C` the target’s parent’s child count. `k` is the query length, `M` the number of matches, and `R` the number of submitted starter rows. The table covers the named functions and their outputs. Database writes and browser rendering are separate costs.

| Operation | Time | Space |
|---|---|---|
| `search` | `O(N)` | `O(H) + O(N)` visits |
| `findPath` | `O(N)` | `O(H) + O(N)` visits |
| `getAllPaths` | `O(N + P)` | `O(H) + O(P)` |
| `countNodes` | `O(N)` | `O(H)` |
| `isLeaf` | `O(1)` | `O(1)` |
| `addNode` | `O(N)` | `O(H)` |
| `planRename` + `applyRename` | `O(N)` | `O(H)` |
| `deleteNode` | `O(N) + O(C)` | `O(H)` |
| `suggest` | `O(N·k + M·H)` | `O(H + M·H)` |
| `relate` | `O(N)` | `O(H)` |
| `buildGroup` | `O(R·N)` | `O(N)` |
| `fromRows` | `O(N log N)` | `O(N)` |
| `layoutTree` | `O(N)` | `O(N)` |

## Validation orders and messages

### Tree invariants (per group)

1. Exactly one root per group, with `parent_id IS NULL`. The root's name is the group name.
2. Every non-root node has exactly one parent, and that parent belongs to the **same group**.
3. Every node has a unique integer `id` (SQLite rowid).
4. Normalized character names are unique within a group. Normalized root (group) names are unique across groups.
5. Every node is reachable from its root. No cycles, no orphans.
6. `countNodes() >= 7` for every group at all times.
7. The root can never be deleted. Only leaf nodes can be deleted. No subtree delete, no reparenting, no parent change on edit.
8. A failed operation mutates **neither** SQLite **nor** memory.
9. Memory and SQLite always describe the same forest.

### Normalization and limits

- `cleanName(s) = String(s ?? '').trim().replace(/\s+/g, ' ')` · `normalizeName(s) = cleanName(s).toLowerCase()`
- Valid name: `/^[A-Za-z0-9 .'-]{1,40}$/` on `cleanName(s)`.
- Profile: each field is `cleanText` (trim; empty → `null`). Limits: `relationship` ≤ 60, `firstAppearance` ≤ 60, `bio` ≤ 280 (newlines allowed in the bio).
- Username: `/^[A-Za-z0-9_]{3,20}$/`, stored lowercased and unique. Password: 8–72 characters.

### Validation orders (first failure wins)

**Add** (`planAdd`):

1. `NAME_REQUIRED`
2. `INVALID_NAME`
3. `PARENT_REQUIRED`
4. `DUPLICATE_NAME`
5. `NOT_FOUND` (parent)

Profile limits are then checked in the service → `INVALID_PROFILE`.

**Delete** (`planDelete`):

0. (client) no selection → `Please search for a character first.`
1. `NAME_REQUIRED`
2. `NOT_FOUND`
3. `ROOT_PROTECTED`
4. `HAS_CHILDREN`
5. `MIN_NODES`

**Edit** (`planRename`, run only if `name` is in the body):

1. Target `NAME_REQUIRED`
2. `NOT_FOUND`
3. New name `NAME_REQUIRED`
4. `INVALID_NAME`
5. `DUPLICATE_NAME` (skipped when the normalized name is unchanged)
6. For the root only: `GROUP_NAME_TAKEN`

Profile limits are then checked → `INVALID_PROFILE`.

**New group** (M6):

1. `GROUP_NAME_REQUIRED`
2. `INVALID_NAME` (group name)
3. `GROUP_NAME_TAKEN`
4. `GROUP_TOO_SMALL` (< 6 non-blank rows) or `GROUP_TOO_LARGE` (> 20)
5. For each row in order: `NAME_REQUIRED` / `INVALID_NAME` / `PARENT_REQUIRED` / `DUPLICATE_NAME` / `PARENT_NOT_EARLIER`

Errors for a row carry `row` (1-based) in the error object.

**Relate** (M6):

- `NAME_REQUIRED` (a, then b)
- `NOT_FOUND` (a, then b)

### Messages (exact strings; server `messages.js` is the source, client copies only what it checks itself)

The first block is the proposal's own wording; keep it verbatim.

| Code / situation | Message |
|---|---|
| `FOUND` | Character found. |
| `NOT_FOUND` | Character not found. |
| `ADDED` | Character added successfully. |
| `DELETED` | Character deleted successfully. |
| `PATH` | Path displayed successfully. |
| `DUPLICATE_NAME` | Character already exists. |
| `HAS_CHILDREN` | Cannot delete: the character has children. |
| `MIN_NODES` | Cannot delete: the tree must keep at least 7 nodes. |
| `ROOT_PROTECTED` | Cannot delete the root node. |
| `NAME_REQUIRED` | Please enter a character name. |
| `PARENT_REQUIRED` | Please enter a parent character. |
| client: no selection | Please search for a character first. |
| `INVALID_NAME` | Names must be 1–40 characters using letters, numbers, spaces, - ' . |
| `INVALID_PROFILE` | Relationship and first appearance can be up to 60 characters; bio up to 280. |
| `UPDATED` | Character updated successfully. |
| `RELATED` | Relationship found. |
| `GROUP_CREATED` | Group created successfully. |
| `GROUP_NAME_REQUIRED` | Please enter a group name. |
| `GROUP_NAME_TAKEN` | A group with this name already exists. |
| `GROUP_TOO_SMALL` | A new group needs at least 6 characters (7 nodes including the group). |
| `GROUP_TOO_LARGE` | A new group can start with at most 20 characters. |
| `PARENT_NOT_EARLIER` | Each parent must be the group or a character listed above it. |
| `GROUP_NOT_FOUND` | Group not found. |
| `UNAUTHORIZED` | Please log in to make changes. |
| `INVALID_CREDENTIALS` | Invalid username or password. |
| `CREDENTIALS_REQUIRED` | Please enter a username and password. |
| `INVALID_USERNAME` | Usernames are 3–20 letters, numbers or underscores. |
| `WEAK_PASSWORD` | Passwords need 8–72 characters. |
| `USERNAME_TAKEN` | That username is taken. |
| `SIGNED_UP` / `LOGGED_IN` | Welcome, {username}. / Logged in as {username}. |
| `LOGGED_OUT` | Logged out. |
| `BAD_REQUEST` | Invalid request. |
| `INTERNAL` | Something went wrong. Please try again. |
| `TREE_UNAVAILABLE` | The saved data is invalid. Run npm run seed:reset to reset it. |

**Friendly delete reasons** are shown in the profile panel and computed from the API's `canDelete` plus `children`. They are hints only; the status messages above stay exact:

- Root: "The group itself can't be deleted."
- Has children: "Can't delete: {name} has {n} child(ren) ({names}). Only characters with no children can be deleted."
- Minimum: "Can't delete: {group} must keep at least 7 nodes."
- Allowed: "Leaf character. Deleting leaves {n-1} nodes."

### Persistence and sync rules

- Mutations: **plan** against the in-memory tree → SQLite **transaction** → **apply** to memory. If anything throws after the transaction starts, rebuild that group's tree from SQLite before the next request. If that rebuild fails, that group becomes unavailable (503).
- `PRAGMA foreign_keys = ON` on every connection. Parameterized SQL only.
- Never wipe at startup. Only `npm run seed:reset` resets.

A rejected validation or rolled-back write leaves the saved tree unchanged. If the write commits and the in-memory apply fails, the server rebuilds the group from the committed rows.

## API

Requests and responses use JSON under `/api`. Group IDs are integers. Encode character names in path segments. Protected endpoints take an `Authorization: Bearer <token>` header.

Errors include `error.code` and `error.message`. Starter row errors also include the 1-based `error.row`, and relationship errors include `error.field` (`a` or `b`).

| Method | Path | Auth | Purpose | Milestone |
|---|---|---|---|---|
| GET | `/api/health` | — | `{ ok: true }` | M0 |
| GET | `/api/groups` | — | List groups `[{ id, name, totalNodes }]` | M3 |
| GET | `/api/groups/:groupId/tree` | — | Tree, count, minimum, Summary paths | M3 |
| GET | `/api/groups/:groupId/search?name=` | — | DFS search + visit order + profile + delete eligibility | M3 |
| GET | `/api/groups/:groupId/path?name=` | — | Root-to-character path + visit order | M3 |
| POST | `/api/groups/:groupId/nodes` | Bearer | Add a character | M3 |
| PATCH | `/api/groups/:groupId/nodes/:name` | Bearer | Rename and/or edit the profile | M3 |
| DELETE | `/api/groups/:groupId/nodes/:name` | Bearer | Delete a leaf | M3 |
| POST | `/api/auth/signup` | — | Create an account → token | M3 |
| POST | `/api/auth/login` | — | Log in → token | M3 |
| POST | `/api/auth/logout` | Bearer | End the session | M3 |
| GET | `/api/auth/me` | Bearer | Current user | M3 |
| GET | `/api/groups/:groupId/suggest?q=` | — | Live suggestions | M6 |
| GET | `/api/groups/:groupId/relate?a=&b=` | — | Lowest common ancestor + route | M6 |
| POST | `/api/groups` | Bearer | Create a group (starter form) | M6 |

A successful relationship response includes `pathA` and `pathB` for the algorithm panel. Group creation returns the saved tree state with database-assigned IDs.

## Security notes

Passwords use scrypt with a random 16-byte salt. Sessions expire after eight hours. The database stores only a SHA-256 hash of each session token, and the browser keeps the bearer token in `sessionStorage`. The API uses parameterized SQL and limits JSON bodies to 20 kB. Account recovery, password reset, and rate limiting are outside the scope of this project.

## Project structure and tests

```text
client/
  src/
    App.jsx                     Workspace state and actions
    components/                 Shared controls and dialogs
    features/                   Tree, profiles, search, groups, and other panels
    services/api.js             API client
    styles/                     Layout and A2 tokens
server/
  src/
    index.js                    Startup and production serving
    app.js, errors.js           Express setup and error responses
    db/                         Schema, seed data, and loaders
    routes/                     Group and account endpoints
    services/                   Forest, writes, and sessions
    tree/                       Tree nodes and algorithms
  tests/                        Server tests and fixtures
data/                           Local SQLite files
scripts/dev.js                  Development process launcher
```

| Test file | Coverage |
|---|---|
| `server/tests/smoke.test.js` | Server health endpoint |
| `server/tests/tree.test.js` | DFS order, paths, counts, mutations, and tree invariants |
| `server/tests/persistence.test.js` | SQLite schema, seeded data, and reloads |
| `server/tests/service.test.js` | Forest isolation, authenticated writes, resynchronization, and sessions |
| `server/tests/api.test.js` | HTTP contracts, validation, authorization, and atomic group creation |
| `client/src/features/tree/layoutTree.test.js` | SVG geometry, row spacing, input purity, and layout growth |
| `server/tests/tree-extras.test.js` | Suggestion ranking, relationship routes, and starter-group validation |

### M7 verification

- **143 tests passed across seven files.** The suite and production build both used the native config loader in the Windows verification environment.
- `npm start` served the built client and API on a free `PORT` because the default port 3001 was occupied.
- Chromium passed all 16 demo steps, the restart check with Rogue’s edited bio and the Fantastic Four group, and keyboard-only search, Show Path, and delete confirmation.
- The dependency audit found the seven allowed direct packages. The traversal audit confirmed that character search, paths, counts, suggestions, and relationships run on the tree. SQLite rechecks the minimum size during delete transactions.
- Direct comparison with the A2 mockups is pending because both artboard links were inaccessible. The implemented UI uses the written A2 layout and tokens.
