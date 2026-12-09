import { describe, expect, it } from 'vitest';
import { computeCatalogStats, extractSections, filterCatalog } from '@utils/catalogFilters';

const SAMPLE_CATALOG = [
  {
    id: '1',
    title: 'Structure and Interpretation of Computer Programs',
    author: 'Harold Abelson',
    section: 'Computer Science',
    year: 1996,
    copies: 5,
    availableCopies: 3,
  },
  {
    id: '2',
    title: 'Invisible Cities',
    author: 'Italo Calvino',
    section: 'Literature',
    year: 1972,
    copies: 4,
    availableCopies: 4,
  },
  {
    id: '3',
    title: 'The Guns of August',
    author: 'Barbara W. Tuchman',
    section: 'History',
    year: 1962,
    copies: 3,
    availableCopies: 0,
  },
];

describe('catalogFilters real-time filtering & metrics', () => {
  it('filters by title or author case-insensitively with whitespace trimming', () => {
    expect(filterCatalog(SAMPLE_CATALOG, { query: '  calvino ' })).toHaveLength(1);
    expect(filterCatalog(SAMPLE_CATALOG, { query: 'INTERPRETATION' })[0].id).toBe('1');
  });

  it('filters by section and combines search + section filters', () => {
    expect(filterCatalog(SAMPLE_CATALOG, { section: 'History' })).toHaveLength(1);
    expect(filterCatalog(SAMPLE_CATALOG, { section: 'computer science', query: 'abelson' })).toHaveLength(1);
    expect(filterCatalog(SAMPLE_CATALOG, { section: 'Literature', query: 'abelson' })).toHaveLength(0);
  });

  it('handles empty/whitespace queries and wrong-type filter params without crashing', () => {
    expect(filterCatalog(SAMPLE_CATALOG, { query: '   ', section: 'All' })).toHaveLength(3);
    expect(filterCatalog(SAMPLE_CATALOG, { query: null, section: null })).toHaveLength(3);
    expect(filterCatalog(SAMPLE_CATALOG, { query: ['bad'], section: {} })).toHaveLength(3);
    expect(filterCatalog(SAMPLE_CATALOG, { query: true, section: NaN })).toHaveLength(3);
  });

  it('handles non-array catalogs and malformed items inside catalog safely', () => {
    expect(filterCatalog(null)).toEqual([]);
    expect(filterCatalog({})).toEqual([]);
    expect(filterCatalog('not-an-array')).toEqual([]);
    expect(filterCatalog(123)).toEqual([]);

    const dirtyCatalog = [null, undefined, [], 42, ...SAMPLE_CATALOG];
    expect(filterCatalog(dirtyCatalog, { section: 'All' })).toHaveLength(3);
    expect(extractSections(dirtyCatalog)).toEqual([
      'All',
      'Computer Science',
      'History',
      'Literature',
    ]);
  });

  it('computes catalog metrics accurately and ignores corrupt entries', () => {
    const stats = computeCatalogStats([...SAMPLE_CATALOG, null, { copies: 'bad', availableCopies: 9 }]);
    expect(stats).toEqual({
      totalTitles: 4,
      totalCopies: 12,
      availableCopies: 7,
      checkedOutCopies: 5,
      sectionCount: 3,
    });
    expect(computeCatalogStats(null)).toEqual({
      totalTitles: 0,
      totalCopies: 0,
      availableCopies: 0,
      checkedOutCopies: 0,
      sectionCount: 0,
    });
  });
});
