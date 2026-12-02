// All SQL is parameterized. Related writes run inside db.transaction().

/**
 * @param {import('better-sqlite3').Database} db
 * @returns {{id:number,name:string,contact:string,address:string,businessName:string,x:number,y:number,autoConnect:boolean,listings:{title:string,price:number}[]}[]}
 *   Sellers ordered by id, each with listings ordered by listing id.
 */
export function listSellers(db) {
  const sellers = db
    .prepare(
      `SELECT id, name, contact, address, business_name AS businessName, x, y, auto_connect AS autoConnect
       FROM sellers ORDER BY id`,
    )
    .all();
  const listings = db.prepare('SELECT seller_id AS sellerId, title, price FROM listings ORDER BY id').all();
  const bySeller = new Map(sellers.map((s) => [s.id, []]));
  for (const l of listings) bySeller.get(l.sellerId)?.push({ title: l.title, price: l.price });
  return sellers.map((s) => ({ ...s, autoConnect: s.autoConnect === 1, listings: bySeller.get(s.id) }));
}

/**
 * @param {import('better-sqlite3').Database} db
 * @returns {{aId:number,bId:number,km:number}[]} Edges ordered by id.
 */
export function listEdges(db) {
  return db.prepare('SELECT a_id AS aId, b_id AS bId, km FROM edges ORDER BY id').all();
}

/** @returns {object|undefined} The seller row with the given normalized business key. */
export function findSellerByBusinessKey(db, key) {
  return db.prepare('SELECT id FROM sellers WHERE business_key = ?').get(key);
}

/** @returns {object|undefined} The store owned by the account, if any. */
export function findSellerByOwner(db, userId) {
  return db.prepare('SELECT id FROM sellers WHERE owner_user_id = ?').get(userId);
}

/** @returns {object|undefined} The seller (with listings) or undefined. */
export function getSeller(db, id) {
  return listSellers(db).find((s) => s.id === id);
}

/** @returns {object|undefined} The buyer or undefined. */
export function getBuyer(db, id) {
  return db
    .prepare(
      `SELECT id, name, contact, business_name AS businessName, looking_for_1 AS lookingFor1,
              looking_for_2 AS lookingFor2, x, y
       FROM buyers WHERE id = ?`,
    )
    .get(id);
}

/**
 * Inserts a seller, its listings and its edges in one transaction.
 * @param {import('better-sqlite3').Database} db
 * @param {{name:string,contact:string,address:string,businessName:string,businessKey:string,x:number,y:number,autoConnect?:boolean}} seller
 * @param {{title:string,titleKey:string,price:number}[]} listings
 * @param {{otherId:number,km:number}[]} edges Connections to existing sellers; stored as (min, max).
 * @returns {number} The new seller id.
 */
export function insertSellerWithListingsAndEdges(db, seller, listings, edges) {
  const run = db.transaction(() => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO sellers (name, contact, address, business_name, business_key, x, y, auto_connect, owner_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        seller.name,
        seller.contact,
        seller.address,
        seller.businessName,
        seller.businessKey,
        seller.x,
        seller.y,
        seller.autoConnect === false ? 0 : 1,
        seller.ownerUserId ?? null,
      );
    const id = Number(lastInsertRowid);
    // The store's business name becomes the account's if the account had none.
    if (seller.ownerUserId) {
      db.prepare('UPDATE users SET business_name = ? WHERE id = ? AND business_name IS NULL').run(seller.businessName, seller.ownerUserId);
    }
    const addListing = db.prepare('INSERT INTO listings (seller_id, title, title_key, price) VALUES (?, ?, ?, ?)');
    for (const l of listings) addListing.run(id, l.title, l.titleKey, l.price);
    const addEdge = db.prepare('INSERT INTO edges (a_id, b_id, km) VALUES (?, ?, ?)');
    for (const e of edges) addEdge.run(Math.min(id, e.otherId), Math.max(id, e.otherId), e.km);
    return id;
  });
  return run();
}

/** @returns {number} The new buyer id. */
export function insertBuyer(db, buyer) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO buyers (name, contact, business_name, looking_for_1, looking_for_2, x, y, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      buyer.name,
      buyer.contact,
      buyer.businessName ?? null,
      buyer.lookingFor1,
      buyer.lookingFor2 ?? null,
      buyer.x,
      buyer.y,
      buyer.userId ?? null,
    );
  return Number(lastInsertRowid);
}

/**
 * @param {{buyerId:number,sellerId:number,matchedTitles:string[],distanceKm:number,path:string[]}} row
 * @returns {number} The new saved result id.
 */
export function insertSavedResult(db, row) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO saved_results (buyer_id, seller_id, matched_titles, distance_km, path)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(row.buyerId, row.sellerId, JSON.stringify(row.matchedTitles), row.distanceKm, JSON.stringify(row.path));
  return Number(lastInsertRowid);
}
