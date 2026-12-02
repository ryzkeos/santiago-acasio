// Derives the comic catalog (what is on sale, and where) from GET /api/sellers.
// This only feeds the suggestion list. Matching itself stays on the server (exact, normalized titles).

export const normalizeTitle = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * @param {{listings:{title:string,price:number}[]}[]} sellers
 * @returns {{key:string,title:string,stores:number,minPrice:number}[]} One entry per distinct normalized
 *   title (first stored spelling), sorted A-Z. O(L log L) for L total listings.
 */
export function buildCatalog(sellers) {
  const byKey = new Map();
  for (const seller of sellers) {
    for (const { title, price } of seller.listings) {
      const key = normalizeTitle(title);
      const entry = byKey.get(key);
      if (!entry) byKey.set(key, { key, title, stores: 1, minPrice: price });
      else {
        entry.stores += 1;
        entry.minPrice = Math.min(entry.minPrice, price);
      }
    }
  }
  return [...byKey.values()].sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
}

/** Suggestions for what the buyer has typed so far: all of them when empty, else titles containing the text. */
export function filterCatalog(catalog, text) {
  const q = normalizeTitle(text);
  return q === '' ? catalog : catalog.filter((c) => c.key.includes(q));
}
