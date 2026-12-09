import { describe, expect, it, vi } from 'vitest';
import { FALLBACK_CATALOG, fetchCatalogSeed, normalizeCatalogPayload } from '@services/catalogService';
import { createDiagnosticLogger } from '@utils/errorLogger';

describe('catalogService async fetch & safe fallback', () => {
  it('fetches and normalizes valid catalog seed array', async () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 'b-1',
          title: '  Clean Code ',
          author: 'Robert C. Martin',
          section: 'Computer Science',
          year: 2008,
          copies: 4,
          availableCopies: 3,
        },
      ],
    });

    const result = await fetchCatalogSeed({
      endpoint: '/catalog-seed.json',
      enableDelay: false,
      fetchImpl: mockFetch,
      logger,
    });

    expect(result.source).toBe('network');
    expect(result.error).toBeNull();
    expect(result.books).toHaveLength(1);
    expect(result.books[0].title).toBe('Clean Code');
    expect(logger.getEntries()).toHaveLength(0);
  });

  it('skips malformed individual records while logging non-crashing warnings', () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    const normalized = normalizeCatalogPayload(
      {
        books: [
          { title: 'Valid Book', author: 'Author A', section: 'History', year: 2001, copies: 2 },
          { title: '   ', author: 'Author B', section: 'History', year: 2001, copies: 2 },
          null,
          { title: 'Bad Year', author: 'Author C', section: 'Science', year: 9999, copies: 1 },
        ],
      },
      undefined,
      logger
    );

    expect(normalized.valid).toBe(true);
    expect(normalized.books).toHaveLength(1);
    expect(normalized.books[0].title).toBe('Valid Book');
    expect(logger.getEntries()).toHaveLength(3);
    expect(logger.getEntries()[0].code).toBe('ERR_CATALOG_RECORD_SKIPPED');
  });

  it('falls back safely when endpoint is empty or non-string', async () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    const result = await fetchCatalogSeed({
      endpoint: '   ',
      enableDelay: false,
      logger,
    });

    expect(result.source).toBe('fallback');
    expect(result.books).toHaveLength(FALLBACK_CATALOG.length);
    expect(result.error?.code).toBe('ERR_CATALOG_ENDPOINT');
  });

  it('falls back safely on HTTP error responses without throwing', async () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    });

    const result = await fetchCatalogSeed({
      endpoint: '/catalog-seed.json',
      enableDelay: false,
      fetchImpl: mockFetch,
      logger,
    });

    expect(result.source).toBe('fallback');
    expect(result.books).toHaveLength(FALLBACK_CATALOG.length);
    expect(result.error?.code).toBe('ERR_CATALOG_HTTP');
    expect(result.error?.context.status).toBe(503);
  });

  it('falls back safely when JSON parsing throws', async () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token < in JSON');
      },
    });

    const result = await fetchCatalogSeed({
      endpoint: '/catalog-seed.json',
      enableDelay: false,
      fetchImpl: mockFetch,
      logger,
    });

    expect(result.source).toBe('fallback');
    expect(result.error?.code).toBe('ERR_CATALOG_PARSE');
    expect(result.error?.rootCause?.name).toBe('SyntaxError');
  });

  it('falls back safely when payload schema is invalid (null, object, or empty)', async () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ unexpected: true }),
    });

    const result = await fetchCatalogSeed({
      endpoint: '/catalog-seed.json',
      enableDelay: false,
      fetchImpl: mockFetch,
      logger,
    });

    expect(result.source).toBe('fallback');
    expect(result.error?.code).toBe('ERR_CATALOG_SCHEMA');
  });

  it('falls back safely when network fetch rejects', async () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    const mockFetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    const result = await fetchCatalogSeed({
      endpoint: '/catalog-seed.json',
      enableDelay: false,
      fetchImpl: mockFetch,
      logger,
    });

    expect(result.source).toBe('fallback');
    expect(result.error?.code).toBe('ERR_CATALOG_NETWORK');
    expect(result.error?.rootCause?.message).toBe('Failed to fetch');
  });
});
