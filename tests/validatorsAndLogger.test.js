import { describe, expect, it } from 'vitest';
import { createDiagnosticLogger, extractRootCause, safeExecute } from '@utils/errorLogger';
import {
  validateBookInput,
  validateBorrowAction,
  validateReturnAction,
  validateSearchQuery,
} from '@utils/validators';

const TEST_CONFIG = {
  maxTitleLength: 40,
  maxAuthorLength: 30,
  maxCopies: 10,
  minYear: 1800,
  maxYear: 2026,
};

describe('validators & edge-case inputs', () => {
  it('accepts valid trimmed book registration input', () => {
    const result = validateBookInput(
      {
        title: '  The Pragmatic Programmer  ',
        author: '  Andrew Hunt  ',
        section: '  Computer Science  ',
        year: '1999',
        copies: 3,
      },
      TEST_CONFIG
    );

    expect(result.valid).toBe(true);
    expect(result.data).toEqual({
      title: 'The Pragmatic Programmer',
      author: 'Andrew Hunt',
      section: 'Computer Science',
      year: 1999,
      copies: 3,
      availableCopies: 3,
    });
  });

  it('rejects empty and whitespace-only strings', () => {
    const result = validateBookInput(
      {
        title: '   \t\n  ',
        author: '',
        section: '   ',
        year: '',
        copies: '   ',
      },
      TEST_CONFIG
    );

    expect(result.valid).toBe(false);
    expect(result.fieldErrors.title).toBeTruthy();
    expect(result.fieldErrors.author).toBeTruthy();
    expect(result.fieldErrors.section).toBeTruthy();
    expect(result.fieldErrors.year).toBeTruthy();
    expect(result.fieldErrors.copies).toBeTruthy();
  });

  it('rejects very large strings and out-of-range numbers', () => {
    const result = validateBookInput(
      {
        title: 'A'.repeat(5000),
        author: 'B'.repeat(1000),
        section: 'C'.repeat(200),
        year: 1200,
        copies: 999999,
      },
      TEST_CONFIG
    );

    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toContain('ERR_VALIDATION_LENGTH');
    expect(result.errors.map((e) => e.code)).toContain('ERR_VALIDATION_RANGE');

    const negativeCheck = validateBookInput(
      {
        title: 'Valid',
        author: 'Valid',
        section: 'Science',
        year: 3050,
        copies: 0,
      },
      TEST_CONFIG
    );
    expect(negativeCheck.valid).toBe(false);
    expect(negativeCheck.fieldErrors.year).toBeTruthy();
    expect(negativeCheck.fieldErrors.copies).toBeTruthy();
  });

  it('rejects wrong types (null, arrays, plain objects, booleans, NaN, non-integers) without throwing', () => {
    for (const badPayload of [null, undefined, [], ['a'], true, false, 123, NaN]) {
      const res = validateBookInput(badPayload, TEST_CONFIG);
      expect(res.valid).toBe(false);
      expect(res.errors[0].code).toBe('ERR_VALIDATION_TYPE');
    }

    const fieldTypeCheck = validateBookInput(
      {
        title: ['Array Title'],
        author: { name: 'Object Author' },
        section: null,
        year: 2020.5,
        copies: true,
      },
      TEST_CONFIG
    );

    expect(fieldTypeCheck.valid).toBe(false);
    expect(fieldTypeCheck.errors).toHaveLength(5);
    expect(fieldTypeCheck.errors.every((e) => e.code === 'ERR_VALIDATION_TYPE')).toBe(true);

    const nanCheck = validateBookInput(
      {
        title: 'Valid',
        author: 'Valid',
        section: 'Science',
        year: NaN,
        copies: Infinity,
      },
      TEST_CONFIG
    );
    expect(nanCheck.valid).toBe(false);
    expect(nanCheck.fieldErrors.year).toBeTruthy();
    expect(nanCheck.fieldErrors.copies).toBeTruthy();
  });

  it('validates search queries and circulation bounds safely', () => {
    expect(validateSearchQuery(null).valid).toBe(false);
    expect(validateSearchQuery([]).valid).toBe(false);
    expect(validateSearchQuery({}).valid).toBe(false);
    expect(validateSearchQuery(false).valid).toBe(false);
    expect(validateSearchQuery(NaN).valid).toBe(false);
    expect(validateSearchQuery('  Knuth ').query).toBe('Knuth');

    expect(validateBorrowAction(null).valid).toBe(false);
    expect(validateBorrowAction({ title: 'Zero', copies: 2, availableCopies: 0 }).code).toBe(
      'ERR_CIRCULATION_UNAVAILABLE'
    );
    expect(validateReturnAction({ title: 'Full', copies: 2, availableCopies: 2 }).code).toBe(
      'ERR_CIRCULATION_FULL_SHELF'
    );
  });
});

describe('non-crashing diagnostic errorLogger', () => {
  it('logs structured diagnostic entries with timestamps, codes, context, and root causes', () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    const root = new Error('Socket timeout');
    const wrapper = new Error('Fetch failed', { cause: root });

    const entry = logger.logError({
      code: 'ERR_TEST_NET',
      message: 'Failed to retrieve archive',
      context: { endpoint: '/catalog-seed.json', retry: 1 },
      cause: wrapper,
    });

    expect(entry.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(entry.code).toBe('ERR_TEST_NET');
    expect(entry.context.endpoint).toBe('/catalog-seed.json');
    expect(entry.rootCause.message).toBe('Fetch failed');
    expect(entry.rootCause.cause.message).toBe('Socket timeout');
  });

  it('never crashes on circular objects, null payloads, or throwing subscribers', () => {
    const logger = createDiagnosticLogger({ silentConsole: true });
    logger.subscribe(() => {
      throw new Error('Listener crashed');
    });

    const circular = { name: 'loop' };
    circular.self = circular;

    expect(() => logger.logError(null)).not.toThrow();
    expect(() => logger.logError(undefined)).not.toThrow();
    expect(() => logger.logError({ cause: circular, context: circular })).not.toThrow();

    const extracted = extractRootCause(circular);
    expect(extracted.message).toContain('[Circular]');

    const safeResult = safeExecute(
      () => {
        throw new RangeError('Out of bounds');
      },
      'safe-fallback',
      { code: 'ERR_RANGE_GUARD' },
      logger
    );

    expect(safeResult).toBe('safe-fallback');
    expect(logger.getEntries()[0].code).toBe('ERR_RANGE_GUARD');
  });
});
