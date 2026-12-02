# Comic Book Collectors Sales System

A point-of-sale web app for a comic book store. Staff log in, a clerk takes an order, and every order moves through two first-in-first-out queues (**On Process**, then **Claim**) before the sale is recorded. Customers never log in. This is a Data Structures & Algorithms project: the queues are a hand-built linked list in [server/src/ds/Queue.js](server/src/ds/Queue.js).

**Roles**

| Role      | Can do                                                                                           | Cannot do                            |
| --------- | ------------------------------------------------------------------------------------------------ | ------------------------------------ |
| **Admin** | Manage products, prices, restocking, clerk accounts and sales records. View products and queues. | Create orders or process/claim them. |
| **Clerk** | Create orders, process the next order, claim the next ready order. View products and queues.     | Manage products, accounts or sales.  |

## Setup

Requires Node 20+.

```bash
npm install     # installs both workspaces (server, client)
npm run seed        # creates the admin account
npm run seed:info   # adds mock products, a clerk, orders and sales
npm run seed:reset  # clears all data
npm run dev     # API on :4000, client on :5173 (Vite proxies /api to :4000)
npm test        # Vitest suite in server/
```

Admin: `admin@local.com / admin777`. Clerk (from `seed:info`): `clerk@local.com / clerk777`.
Restart `npm run dev` after seeding so the queues reload.

## Order flow

```
Clerk creates order ──► [ON PROCESS queue] ──process next──► [CLAIM queue] ──claim next──► Sale recorded
     (stock deducted here)                                                    (status CLAIMED)
```

- Stock is deducted **once**, when the order joins On Process. If any line is short the whole order is rejected.
- Processing and claiming never touch stock.
- A sale row is written only when an order is claimed.

## Data structure: linked-list queue

```
head                                              tail
 │                                                 │
 ▼                                                 ▼
[ A | ●]──►[ B | ●]──►[ C | ●]──►[ D | null ]
FRONT (next out)                    REAR (last in)
```

Each node holds a value and a `next` pointer. The queue keeps a `head` and a `tail` pointer plus a size counter. New items attach after the tail, and items leave from the head.

**Why a linked list?** Enqueue and dequeue each touch only one end, so both are O(1) with no shifting. An array-backed queue using `Array.shift()` is O(n) because every element moves down one slot. A linked list also has no fixed capacity.

| Operation                    | What it does                                | Time | Space       |
| ---------------------------- | ------------------------------------------- | ---- | ----------- |
| `enqueue(value)`             | Attach a node after `tail`                  | O(1) | O(1)        |
| `dequeue()`                  | Detach the `head` node and return its value | O(1) | O(1)        |
| `peek()`                     | Read the head value without removing it     | O(1) | O(1)        |
| `isEmpty()`                  | `size === 0`                                | O(1) | O(1)        |
| `size()`                     | Return the counter                          | O(1) | O(1)        |
| `traverse(fn)` / `toArray()` | Walk head to tail                           | O(n) | O(1) / O(n) |
| `Queue.from(iterable)`       | Enqueue each item in order                  | O(n) | O(n)        |

**Two independent queues.** [queueManager.js](server/src/queues/queueManager.js) owns two separate `Queue` instances:

- `onProcess` holds orders that have been placed and are waiting to be processed.
- `claim` holds orders that are processed and waiting for the customer to pick them up.

**Persistence.** SQLite is the source of truth and the queues are an in-memory index of it. Every change runs the DB transaction first and then updates the queue, so if the database throws, the queue is untouched. On boot the queues are rebuilt in O(n): `onProcess` from `ON_PROCESS` orders ordered by `created_at, id`, and `claim` from `READY` orders ordered by `processed_at, id`.

**Why strict FIFO?** Only the front of a queue can ever be removed. There is no cancellation, reordering, priority, or removal from the middle. That is what makes both ends O(1), and the API deliberately has no endpoint that targets a specific order.

## Project structure

```
├── server/
│   ├── src/
│   │   ├── index.js           boot: db → rebuild queues → listen
│   │   ├── app.js             Express app (exported for tests)
│   │   ├── ds/Queue.js        custom linked-list queue
│   │   ├── db/                connection, schema.sql, seed
│   │   ├── queues/queueManager.js   owns the two queues
│   │   ├── middleware/        auth.js, error.js
│   │   └── routes/            auth, products, users, orders, queues, sales
│   └── tests/                 Vitest suites
└── client/
    └── src/                   React app: api.js, auth.jsx, pages/, components/
```

## API reference

Base path `/api`, JSON in and out. Errors look like `{ "error": { "code": "STRING_CODE", "message": "..." } }`.
Status codes: 400 validation, 401 not logged in, 403 wrong role, 404 not found, 409 conflict (insufficient stock, empty queue).

| Method | Path                      | Role   | Notes                                                 |
| ------ | ------------------------- | ------ | ----------------------------------------------------- |
| POST   | `/auth/login`             | public | `{ username, password }` → `{ token, user }`          |
| GET    | `/auth/me`                | any    | Current user                                          |
| GET    | `/products`               | any    | Optional `?q=` on title or publisher                  |
| GET    | `/products/:id`           | any    |                                                       |
| POST   | `/products`               | admin  | Create (201)                                          |
| PATCH  | `/products/:id`           | admin  | Edit details and price. Not stock.                    |
| POST   | `/products/:id/restock`   | admin  | `{ quantity }` is added to stock                      |
| GET    | `/users`                  | admin  | List users                                            |
| POST   | `/users`                  | admin  | Create a clerk                                        |
| PATCH  | `/users/:id`              | admin  | `fullName`, `password`, `active`                      |
| GET    | `/sales`                  | admin  | Summary and sales. Optional `?from=&to=` (YYYY-MM-DD) |
| POST   | `/orders`                 | clerk  | Create order → On Process (201) `{ order, position }` |
| GET    | `/orders/:id`             | any    | Order with items and status                           |
| GET    | `/queues`                 | any    | Snapshot of both queues                               |
| POST   | `/queues/on-process/next` | clerk  | Move the head to Claim → `{ order }`                  |
| POST   | `/queues/claim/next`      | clerk  | Claim the head → `{ order, sale }`                    |
