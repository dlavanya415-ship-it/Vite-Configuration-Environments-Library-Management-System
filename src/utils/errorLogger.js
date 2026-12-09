function safeSerialize(value) {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  if (typeof value === 'symbol' || typeof value === 'function') {
    return value.toString();
  }

  const seen = new WeakSet();
  try {
    return JSON.stringify(value, (key, val) => {
      if (typeof val === 'object' && val !== null) {
        if (seen.has(val)) {
          return '[Circular]';
        }
        seen.add(val);
      }
      if (typeof val === 'bigint') {
        return val.toString();
      }
      return val;
    });
  } catch {
    return '[Unserializable Object]';
  }
}

/**
 * Safely extracts structured root-cause information from any thrown or passed value.
 * Never throws, even on circular objects or malformed Error instances.
 */
export function extractRootCause(cause, depth = 0) {
  if (cause === undefined || cause === null) {
    return null;
  }
  if (depth > 3) {
    return { message: 'Nested cause depth limit reached' };
  }

  if (cause instanceof Error) {
    const info = {
      name: typeof cause.name === 'string' ? cause.name : 'Error',
      message: typeof cause.message === 'string' ? cause.message : 'Unknown error',
    };
    if (cause.cause !== undefined) {
      info.cause = extractRootCause(cause.cause, depth + 1);
    }
    return info;
  }

  if (typeof cause === 'string') {
    return { message: cause };
  }

  return { message: safeSerialize(cause) };
}

function sanitizeContext(context) {
  if (context === null || context === undefined) {
    return {};
  }
  if (typeof context !== 'object' || Array.isArray(context)) {
    return { value: safeSerialize(context) };
  }
  const clean = {};
  for (const [key, val] of Object.entries(context)) {
    if (val === undefined) continue;
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean' || val === null) {
      clean[key] = val;
    } else {
      clean[key] = safeSerialize(val);
    }
  }
  return clean;
}

/**
 * Creates a non-crashing structured diagnostic logger with subscriber notifications.
 */
export function createDiagnosticLogger({ maxEntries = 100, silentConsole = false } = {}) {
  const entries = [];
  const listeners = new Set();
  let counter = 0;

  const isTestEnv =
    typeof process !== 'undefined' && Boolean(process.env && process.env.VITEST);

  function notify() {
    const snapshot = entries.slice();
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch {
        // Non-crashing guarantee: subscriber failures are isolated
      }
    }
  }

  function logError(payload) {
    try {
      const safePayload =
        payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};

      const code =
        typeof safePayload.code === 'string' && safePayload.code.trim().length > 0
          ? safePayload.code.trim()
          : 'ERR_UNKNOWN';

      const message =
        typeof safePayload.message === 'string' && safePayload.message.trim().length > 0
          ? safePayload.message.trim()
          : typeof payload === 'string' && payload.trim().length > 0
            ? payload.trim()
            : 'An unexpected diagnostic event occurred.';

      const severity =
        safePayload.severity === 'warn' || safePayload.severity === 'info'
          ? safePayload.severity
          : 'error';

      counter += 1;
      const entry = Object.freeze({
        id: `diag-${Date.now()}-${counter}`,
        timestamp: new Date().toISOString(),
        severity,
        code,
        message,
        context: Object.freeze(sanitizeContext(safePayload.context)),
        rootCause: extractRootCause(safePayload.cause),
      });

      entries.unshift(entry);
      if (entries.length > maxEntries) {
        entries.length = maxEntries;
      }

      if (!silentConsole && !isTestEnv && typeof console !== 'undefined') {
        const logFn = severity === 'warn' ? console.warn : severity === 'info' ? console.info : console.error;
        if (typeof logFn === 'function') {
          logFn(`[${entry.code}] ${entry.message}`, {
            timestamp: entry.timestamp,
            context: entry.context,
            rootCause: entry.rootCause,
          });
        }
      }

      notify();
      return entry;
    } catch {
      // Absolute last-resort non-crashing boundary
      return null;
    }
  }

  function getEntries() {
    return entries.slice();
  }

  function clear() {
    entries.length = 0;
    notify();
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') {
      return () => {};
    }
    listeners.add(listener);
    try {
      listener(entries.slice());
    } catch {
      // Isolate listener errors
    }
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    logError,
    getEntries,
    clear,
    subscribe,
  };
}

export const diagnosticLogger = createDiagnosticLogger();

/**
 * Executes a synchronous callback inside a non-crashing boundary.
 */
export function safeExecute(fn, fallbackValue = null, errorMeta = {}, logger = diagnosticLogger) {
  if (typeof fn !== 'function') {
    logger.logError({
      code: errorMeta.code || 'ERR_INVALID_CALLBACK',
      message: errorMeta.message || 'safeExecute expected a function callback.',
      context: { receivedType: typeof fn, ...(errorMeta.context || {}) },
      severity: 'warn',
    });
    return fallbackValue;
  }

  try {
    return fn();
  } catch (err) {
    logger.logError({
      code: errorMeta.code || 'ERR_SAFE_EXECUTE',
      message: errorMeta.message || 'Handled runtime exception safely.',
      context: errorMeta.context || {},
      cause: err,
      severity: errorMeta.severity || 'error',
    });
    return fallbackValue;
  }
}
