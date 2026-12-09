export const DEFAULT_LIBRARY_CONFIG = Object.freeze({
  libraryName: 'Athenaeum Research Library',
  catalogEndpoint: '/catalog-seed.json',
  defaultSection: 'All',
  maxTitleLength: 120,
  maxAuthorLength: 80,
  maxCopies: 50,
  minYear: 1450,
  maxYear: 2027,
  toastDurationMs: 3800,
  enableSkeletonDelay: true,
});

function isPlainEnvObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

/**
 * Safely parses a non-empty string from an environment variable.
 * Rejects empty/whitespace strings and non-string values.
 */
export function parseEnvString(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

/**
 * Safely parses a strict finite integer within [min, max].
 * Rejects booleans, arrays, objects, NaN, Infinity, floats, and empty strings.
 */
export function parseEnvInt(value, fallback, { min = -Infinity, max = Infinity } = {}) {
  if (typeof value === 'boolean' || value === null || value === undefined || typeof value === 'object') {
    return fallback;
  }

  let parsed;
  if (typeof value === 'number') {
    parsed = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0 || !/^-?\d+$/.test(trimmed)) {
      return fallback;
    }
    parsed = Number(trimmed);
  } else {
    return fallback;
  }

  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    return fallback;
  }

  if (parsed < min || parsed > max) {
    return fallback;
  }

  return parsed;
}

/**
 * Safely parses a boolean value from common env representations.
 */
export function parseEnvBoolean(value, fallback) {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
      return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'no') {
      return false;
    }
  }
  return fallback;
}

/**
 * Resolves and normalizes externalized Vite runtime configuration with safe defaults.
 */
export function resolveLibraryConfig(envSource = import.meta.env) {
  const env = isPlainEnvObject(envSource) ? envSource : {};

  let minYear = parseEnvInt(env.VITE_MIN_YEAR, DEFAULT_LIBRARY_CONFIG.minYear, {
    min: 1000,
    max: 3000,
  });
  let maxYear = parseEnvInt(env.VITE_MAX_YEAR, DEFAULT_LIBRARY_CONFIG.maxYear, {
    min: 1000,
    max: 3000,
  });

  if (minYear > maxYear) {
    minYear = DEFAULT_LIBRARY_CONFIG.minYear;
    maxYear = DEFAULT_LIBRARY_CONFIG.maxYear;
  }

  return Object.freeze({
    libraryName: parseEnvString(env.VITE_LIBRARY_NAME, DEFAULT_LIBRARY_CONFIG.libraryName),
    catalogEndpoint: parseEnvString(env.VITE_CATALOG_ENDPOINT, DEFAULT_LIBRARY_CONFIG.catalogEndpoint),
    defaultSection: parseEnvString(env.VITE_DEFAULT_SECTION, DEFAULT_LIBRARY_CONFIG.defaultSection),
    maxTitleLength: parseEnvInt(env.VITE_MAX_TITLE_LENGTH, DEFAULT_LIBRARY_CONFIG.maxTitleLength, {
      min: 10,
      max: 500,
    }),
    maxAuthorLength: parseEnvInt(env.VITE_MAX_AUTHOR_LENGTH, DEFAULT_LIBRARY_CONFIG.maxAuthorLength, {
      min: 5,
      max: 300,
    }),
    maxCopies: parseEnvInt(env.VITE_MAX_COPIES, DEFAULT_LIBRARY_CONFIG.maxCopies, {
      min: 1,
      max: 10000,
    }),
    minYear,
    maxYear,
    toastDurationMs: parseEnvInt(env.VITE_TOAST_DURATION_MS, DEFAULT_LIBRARY_CONFIG.toastDurationMs, {
      min: 800,
      max: 30000,
    }),
    enableSkeletonDelay: parseEnvBoolean(
      env.VITE_ENABLE_SKELETON_DELAY,
      DEFAULT_LIBRARY_CONFIG.enableSkeletonDelay
    ),
  });
}

export const libraryConfig = resolveLibraryConfig();
