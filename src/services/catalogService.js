import { libraryConfig } from '@config/libraryConfig';
import { diagnosticLogger } from '@utils/errorLogger';
import { isPlainObject, parseStrictInteger, validateBookInput } from '@utils/validators';

export const FALLBACK_CATALOG = Object.freeze([
  {
    id: 'fallback-01',
    title: 'The Pragmatic Programmer',
    author: 'David Thomas, Andrew Hunt',
    section: 'Computer Science',
    year: 1999,
    copies: 3,
    availableCopies: 3,
    callNumber: 'QA76.6 .H85',
    isbn: '978-0-135-95705-9',
  },
  {
    id: 'fallback-02',
    title: 'The Elements of Typographic Style',
    author: 'Robert Bringhurst',
    section: 'Architecture',
    year: 1992,
    copies: 2,
    availableCopies: 2,
    callNumber: 'Z246 .B74',
    isbn: '978-0-881-79212-6',
  },
  {
    id: 'fallback-03',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    section: 'History',
    year: 1964,
    copies: 4,
    availableCopies: 3,
    callNumber: 'B580 .M39',
    isbn: '978-0-140-44933-4',
  },
  {
    id: 'fallback-04',
    title: 'On the Origin of Species',
    author: 'Charles Darwin',
    section: 'Science',
    year: 1859,
    copies: 2,
    availableCopies: 1,
    callNumber: 'QH365 .O2',
    isbn: '978-0-451-52906-0',
  },
]);

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function generateCallNumber(section, index) {
  const prefix =
    typeof section === 'string' && section.trim().length >= 2
      ? section.trim().slice(0, 2).toUpperCase()
      : 'GN';
  return `${prefix}${100 + index} .L7`;
}

/**
 * Normalizes and validates raw catalog payloads fetched from static JSON or remote endpoints.
 * Skips malformed records gracefully while logging diagnostics.
 */
export function normalizeCatalogPayload(payload, config = libraryConfig, logger = diagnosticLogger) {
  const rawList = Array.isArray(payload)
    ? payload
    : isPlainObject(payload) && Array.isArray(payload.books)
      ? payload.books
      : null;

  if (!rawList) {
    return { valid: false, books: [] };
  }

  const normalized = [];

  rawList.forEach((entry, idx) => {
    const check = validateBookInput(entry, config);
    if (!check.valid) {
      logger.logError({
        code: 'ERR_CATALOG_RECORD_SKIPPED',
        message: `Skipped malformed seed record at index ${idx}.`,
        context: { index: idx, errors: check.errors.map((e) => e.code).join(', ') },
        severity: 'warn',
      });
      return;
    }

    const rawAvailable = parseStrictInteger(entry.availableCopies);
    const availableCopies =
      rawAvailable !== null && rawAvailable >= 0 && rawAvailable <= check.data.copies
        ? rawAvailable
        : check.data.copies;

    normalized.push({
      id:
        typeof entry.id === 'string' && entry.id.trim().length > 0
          ? entry.id.trim()
          : `seed-${idx + 1}`,
      title: check.data.title,
      author: check.data.author,
      section: check.data.section,
      year: check.data.year,
      copies: check.data.copies,
      availableCopies,
      callNumber:
        typeof entry.callNumber === 'string' && entry.callNumber.trim().length > 0
          ? entry.callNumber.trim()
          : generateCallNumber(check.data.section, idx + 1),
      isbn:
        typeof entry.isbn === 'string' && entry.isbn.trim().length > 0
          ? entry.isbn.trim()
          : 'Unassigned',
    });
  });

  return { valid: true, books: normalized };
}

/**
 * Fetches the library catalog asynchronously with non-crashing fallback and diagnostic logging.
 */
export async function fetchCatalogSeed({
  endpoint = libraryConfig.catalogEndpoint,
  enableDelay = libraryConfig.enableSkeletonDelay,
  delayMs = 420,
  fetchImpl = globalThis.fetch,
  logger = diagnosticLogger,
  config = libraryConfig,
} = {}) {
  const safeEndpoint =
    typeof endpoint === 'string' && endpoint.trim().length > 0 ? endpoint.trim() : '';

  if (enableDelay && Number.isFinite(delayMs) && delayMs > 0) {
    await wait(delayMs);
  }

  if (!safeEndpoint) {
    const entry = logger.logError({
      code: 'ERR_CATALOG_ENDPOINT',
      message: 'Catalog endpoint is empty or invalid; loaded built-in fallback archive.',
      context: { endpoint: String(endpoint) },
      severity: 'error',
    });
    return {
      books: FALLBACK_CATALOG.map((book) => ({ ...book })),
      source: 'fallback',
      error: entry,
    };
  }

  if (typeof fetchImpl !== 'function') {
    const entry = logger.logError({
      code: 'ERR_CATALOG_FETCH_UNAVAILABLE',
      message: 'Fetch API is unavailable in this runtime; loaded built-in fallback archive.',
      context: { endpoint: safeEndpoint },
      severity: 'error',
    });
    return {
      books: FALLBACK_CATALOG.map((book) => ({ ...book })),
      source: 'fallback',
      error: entry,
    };
  }

  try {
    const response = await fetchImpl(safeEndpoint, {
      headers: { Accept: 'application/json' },
    });

    if (!response || !response.ok) {
      const status = response ? response.status : 'NO_RESPONSE';
      const entry = logger.logError({
        code: 'ERR_CATALOG_HTTP',
        message: `Catalog request failed with HTTP ${status}; loaded built-in fallback archive.`,
        context: { endpoint: safeEndpoint, status },
        cause: new Error(`HTTP ${status} ${response?.statusText || ''}`.trim()),
        severity: 'error',
      });
      return {
        books: FALLBACK_CATALOG.map((book) => ({ ...book })),
        source: 'fallback',
        error: entry,
      };
    }

    let payload;
    try {
      payload = await response.json();
    } catch (parseErr) {
      const entry = logger.logError({
        code: 'ERR_CATALOG_PARSE',
        message: 'Catalog JSON payload could not be parsed; loaded built-in fallback archive.',
        context: { endpoint: safeEndpoint },
        cause: parseErr,
        severity: 'error',
      });
      return {
        books: FALLBACK_CATALOG.map((book) => ({ ...book })),
        source: 'fallback',
        error: entry,
      };
    }

    const normalized = normalizeCatalogPayload(payload, config, logger);
    if (!normalized.valid || normalized.books.length === 0) {
      const entry = logger.logError({
        code: 'ERR_CATALOG_SCHEMA',
        message: 'Catalog payload did not contain valid book records; loaded built-in fallback archive.',
        context: { endpoint: safeEndpoint, payloadType: Array.isArray(payload) ? 'array' : typeof payload },
        severity: 'error',
      });
      return {
        books: FALLBACK_CATALOG.map((book) => ({ ...book })),
        source: 'fallback',
        error: entry,
      };
    }

    return {
      books: normalized.books,
      source: 'network',
      error: null,
    };
  } catch (networkErr) {
    const entry = logger.logError({
      code: 'ERR_CATALOG_NETWORK',
      message: 'Network error while fetching catalog seed; loaded built-in fallback archive.',
      context: { endpoint: safeEndpoint },
      cause: networkErr,
      severity: 'error',
    });
    return {
      books: FALLBACK_CATALOG.map((book) => ({ ...book })),
      source: 'fallback',
      error: entry,
    };
  }
}
