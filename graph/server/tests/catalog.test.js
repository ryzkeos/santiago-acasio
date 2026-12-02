import { describe, expect, it } from 'vitest';
import { buildCatalog, filterCatalog, normalizeTitle } from '../../client/src/services/catalog.js';

const sellers = [
  { listings: [{ title: 'Spider-Man #1', price: 250 }, { title: 'Batman #1', price: 420 }] },
  { listings: [{ title: '  batman   #1 ', price: 300 }, { title: 'Saga #1', price: 380 }] },
  { listings: [] },
];

describe('buildCatalog', () => {
  it('merges the same title across stores (normalized), counting stores and keeping the lowest price', () => {
    const batman = buildCatalog(sellers).find((c) => c.key === 'batman #1');
    expect(batman).toEqual({ key: 'batman #1', title: 'Batman #1', stores: 2, minPrice: 300 });
  });

  it('lists each distinct comic once, sorted A-Z', () => {
    expect(buildCatalog(sellers).map((c) => c.title)).toEqual(['Batman #1', 'Saga #1', 'Spider-Man #1']);
  });

  it('is empty when no seller lists anything', () => {
    expect(buildCatalog([])).toEqual([]);
    expect(buildCatalog([{ listings: [] }])).toEqual([]);
  });
});

describe('filterCatalog', () => {
  const catalog = buildCatalog(sellers);

  it('returns everything for empty or blank text', () => {
    expect(filterCatalog(catalog, '')).toHaveLength(3);
    expect(filterCatalog(catalog, '   ')).toHaveLength(3);
  });

  it('matches case-insensitively on any part of the title', () => {
    expect(filterCatalog(catalog, 'BATM').map((c) => c.title)).toEqual(['Batman #1']);
    expect(filterCatalog(catalog, '#1')).toHaveLength(3);
  });

  it('returns nothing when no title contains the text', () => {
    expect(filterCatalog(catalog, 'akira')).toEqual([]);
  });
});

describe('normalizeTitle', () => {
  it('trims, collapses whitespace and lowercases (same rule as the server)', () => {
    expect(normalizeTitle('  Saga   #1 ')).toBe('saga #1');
  });
});
