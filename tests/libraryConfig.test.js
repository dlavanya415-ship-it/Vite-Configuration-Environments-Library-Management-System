import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIBRARY_CONFIG,
  parseEnvBoolean,
  parseEnvInt,
  parseEnvString,
  resolveLibraryConfig,
} from '@config/libraryConfig';

describe('libraryConfig environment resolution', () => {
  it('returns frozen defaults when env source is empty or missing', () => {
    const config = resolveLibraryConfig({});
    expect(config).toEqual(DEFAULT_LIBRARY_CONFIG);
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('safely handles wrong-type envSource values without throwing', () => {
    expect(resolveLibraryConfig(null)).toEqual(DEFAULT_LIBRARY_CONFIG);
    expect(resolveLibraryConfig(undefined)).toEqual(DEFAULT_LIBRARY_CONFIG);
    expect(resolveLibraryConfig([])).toEqual(DEFAULT_LIBRARY_CONFIG);
    expect(resolveLibraryConfig('invalid')).toEqual(DEFAULT_LIBRARY_CONFIG);
    expect(resolveLibraryConfig(42)).toEqual(DEFAULT_LIBRARY_CONFIG);
    expect(resolveLibraryConfig(true)).toEqual(DEFAULT_LIBRARY_CONFIG);
  });

  it('parses and trims valid externalized runtime settings', () => {
    const config = resolveLibraryConfig({
      VITE_LIBRARY_NAME: '  Bodleian Annex  ',
      VITE_CATALOG_ENDPOINT: ' /api/catalog.json ',
      VITE_DEFAULT_SECTION: ' Computer Science ',
      VITE_MAX_TITLE_LENGTH: '180',
      VITE_MAX_AUTHOR_LENGTH: '100',
      VITE_MAX_COPIES: '25',
      VITE_MIN_YEAR: '1500',
      VITE_MAX_YEAR: '2026',
      VITE_TOAST_DURATION_MS: '5000',
      VITE_ENABLE_SKELETON_DELAY: 'false',
    });

    expect(config).toEqual({
      libraryName: 'Bodleian Annex',
      catalogEndpoint: '/api/catalog.json',
      defaultSection: 'Computer Science',
      maxTitleLength: 180,
      maxAuthorLength: 100,
      maxCopies: 25,
      minYear: 1500,
      maxYear: 2026,
      toastDurationMs: 5000,
      enableSkeletonDelay: false,
    });
  });

  it('rejects empty/whitespace strings and out-of-range or wrong-type numeric env values', () => {
    const config = resolveLibraryConfig({
      VITE_LIBRARY_NAME: '   ',
      VITE_CATALOG_ENDPOINT: '',
      VITE_DEFAULT_SECTION: '\t\n',
      VITE_MAX_TITLE_LENGTH: '-50',
      VITE_MAX_AUTHOR_LENGTH: '999999',
      VITE_MAX_COPIES: '12.5',
      VITE_MIN_YEAR: 'NaN',
      VITE_MAX_YEAR: 'not-a-year',
      VITE_TOAST_DURATION_MS: '100',
      VITE_ENABLE_SKELETON_DELAY: 'maybe',
    });

    expect(config).toEqual(DEFAULT_LIBRARY_CONFIG);
  });

  it('reverts inverted minYear/maxYear bounds back to safe defaults', () => {
    const config = resolveLibraryConfig({
      VITE_MIN_YEAR: '2030',
      VITE_MAX_YEAR: '1900',
    });

    expect(config.minYear).toBe(DEFAULT_LIBRARY_CONFIG.minYear);
    expect(config.maxYear).toBe(DEFAULT_LIBRARY_CONFIG.maxYear);
  });

  it('handles wrong types in low-level env parsers', () => {
    expect(parseEnvString(null, 'fallback')).toBe('fallback');
    expect(parseEnvString(['array'], 'fallback')).toBe('fallback');
    expect(parseEnvString({}, 'fallback')).toBe('fallback');
    expect(parseEnvString(true, 'fallback')).toBe('fallback');

    expect(parseEnvInt(true, 10, { min: 1, max: 100 })).toBe(10);
    expect(parseEnvInt([], 10, { min: 1, max: 100 })).toBe(10);
    expect(parseEnvInt({}, 10, { min: 1, max: 100 })).toBe(10);
    expect(parseEnvInt(NaN, 10, { min: 1, max: 100 })).toBe(10);
    expect(parseEnvInt(Infinity, 10, { min: 1, max: 100 })).toBe(10);
    expect(parseEnvInt(15.7, 10, { min: 1, max: 100 })).toBe(10);

    expect(parseEnvBoolean('1', false)).toBe(true);
    expect(parseEnvBoolean('YES', false)).toBe(true);
    expect(parseEnvBoolean('0', true)).toBe(false);
    expect(parseEnvBoolean('NO', true)).toBe(false);
    expect(parseEnvBoolean(null, true)).toBe(true);
    expect(parseEnvBoolean([], false)).toBe(false);
  });
});
