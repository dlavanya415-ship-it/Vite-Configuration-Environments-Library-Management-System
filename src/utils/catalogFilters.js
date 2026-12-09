import { isPlainObject, parseStrictInteger, validateSearchQuery } from '@utils/validators';

/**
 * Extracts sorted unique section names from catalog items, always starting with 'All'.
 */
export function extractSections(catalog) {
  const sections = new Set();
  if (Array.isArray(catalog)) {
    for (const item of catalog) {
      if (isPlainObject(item) && typeof item.section === 'string') {
        const clean = item.section.trim();
        if (clean.length > 0) {
          sections.add(clean);
        }
      }
    }
  }
  return ['All', ...Array.from(sections).sort((a, b) => a.localeCompare(b))];
}

/**
 * Filters the catalog in real time by title/author query and active section.
 * Safe against non-array catalogs, malformed items, and wrong-type filter params.
 */
export function filterCatalog(catalog, { query = '', section = 'All' } = {}) {
  if (!Array.isArray(catalog)) {
    return [];
  }

  const queryCheck = validateSearchQuery(query);
  const normalizedQuery = queryCheck.valid ? queryCheck.query.toLowerCase() : '';

  const normalizedSection =
    typeof section === 'string' && section.trim().length > 0
      ? section.trim()
      : 'All';
  const matchAllSections = normalizedSection.toLowerCase() === 'all';

  return catalog.filter((book) => {
    if (!isPlainObject(book)) {
      return false;
    }
    const title = typeof book.title === 'string' ? book.title : '';
    const author = typeof book.author === 'string' ? book.author : '';
    const bookSection = typeof book.section === 'string' ? book.section.trim() : '';

    if (!matchAllSections && bookSection.toLowerCase() !== normalizedSection.toLowerCase()) {
      return false;
    }

    if (normalizedQuery.length > 0) {
      const haystackTitle = title.toLowerCase();
      const haystackAuthor = author.toLowerCase();
      return (
        haystackTitle.includes(normalizedQuery) ||
        haystackAuthor.includes(normalizedQuery)
      );
    }

    return true;
  });
}

/**
 * Computes aggregate library inventory metrics safely.
 */
export function computeCatalogStats(catalog) {
  if (!Array.isArray(catalog)) {
    return {
      totalTitles: 0,
      totalCopies: 0,
      availableCopies: 0,
      checkedOutCopies: 0,
      sectionCount: 0,
    };
  }

  let totalTitles = 0;
  let totalCopies = 0;
  let availableCopies = 0;
  const sections = new Set();

  for (const item of catalog) {
    if (!isPlainObject(item)) continue;
    totalTitles += 1;
    const copies = parseStrictInteger(item.copies);
    const available = parseStrictInteger(item.availableCopies);
    if (copies !== null && copies > 0) {
      totalCopies += copies;
      if (available !== null && available >= 0) {
        availableCopies += Math.min(available, copies);
      }
    }
    if (typeof item.section === 'string' && item.section.trim().length > 0) {
      sections.add(item.section.trim());
    }
  }

  return {
    totalTitles,
    totalCopies,
    availableCopies,
    checkedOutCopies: Math.max(0, totalCopies - availableCopies),
    sectionCount: sections.size,
  };
}
