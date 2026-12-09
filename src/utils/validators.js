import { libraryConfig } from '@config/libraryConfig';

export function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Parses a strict finite integer from a number or clean integer string.
 * Rejects booleans, arrays, objects, NaN, Infinity, floats, and whitespace-only strings.
 */
export function parseStrictInteger(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && Number.isInteger(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0 || !/^-?\d+$/.test(trimmed)) {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && Number.isInteger(parsed) ? parsed : null;
  }
  return null;
}

function validateTextField(rawValue, fieldName, label, maxLength) {
  if (typeof rawValue !== 'string') {
    return {
      ok: false,
      error: {
        field: fieldName,
        code: 'ERR_VALIDATION_TYPE',
        message: `${label} must be a text string (received ${Array.isArray(rawValue) ? 'array' : rawValue === null ? 'null' : typeof rawValue}).`,
      },
    };
  }

  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      error: {
        field: fieldName,
        code: 'ERR_VALIDATION_EMPTY',
        message: `${label} is required and cannot be empty or whitespace.`,
      },
    };
  }

  if (trimmed.length > maxLength) {
    return {
      ok: false,
      error: {
        field: fieldName,
        code: 'ERR_VALIDATION_LENGTH',
        message: `${label} must not exceed ${maxLength} characters (received ${trimmed.length}).`,
      },
    };
  }

  return { ok: true, value: trimmed };
}

/**
 * Validates and normalizes a new book registration payload against config limits.
 * Never throws regardless of input type or shape.
 */
export function validateBookInput(rawInput, config = libraryConfig) {
  const safeConfig = isPlainObject(config) ? config : libraryConfig;

  if (!isPlainObject(rawInput)) {
    const receivedType = Array.isArray(rawInput)
      ? 'array'
      : rawInput === null
        ? 'null'
        : typeof rawInput;
    const err = {
      field: 'form',
      code: 'ERR_VALIDATION_TYPE',
      message: `Book input must be a plain object (received ${receivedType}).`,
    };
    return {
      valid: false,
      data: null,
      errors: [err],
      fieldErrors: { form: err.message },
    };
  }

  const errors = [];
  const fieldErrors = {};

  const titleCheck = validateTextField(
    rawInput.title,
    'title',
    'Book title',
    safeConfig.maxTitleLength
  );
  if (!titleCheck.ok) {
    errors.push(titleCheck.error);
    fieldErrors.title = titleCheck.error.message;
  }

  const authorCheck = validateTextField(
    rawInput.author,
    'author',
    'Author name',
    safeConfig.maxAuthorLength
  );
  if (!authorCheck.ok) {
    errors.push(authorCheck.error);
    fieldErrors.author = authorCheck.error.message;
  }

  const sectionCheck = validateTextField(rawInput.section, 'section', 'Section', 60);
  if (!sectionCheck.ok) {
    errors.push(sectionCheck.error);
    fieldErrors.section = sectionCheck.error.message;
  }

  const parsedYear = parseStrictInteger(rawInput.year);
  if (parsedYear === null) {
    const err = {
      field: 'year',
      code: 'ERR_VALIDATION_TYPE',
      message: `Publication year must be a whole integer between ${safeConfig.minYear} and ${safeConfig.maxYear}.`,
    };
    errors.push(err);
    fieldErrors.year = err.message;
  } else if (parsedYear < safeConfig.minYear || parsedYear > safeConfig.maxYear) {
    const err = {
      field: 'year',
      code: 'ERR_VALIDATION_RANGE',
      message: `Publication year (${parsedYear}) must be between ${safeConfig.minYear} and ${safeConfig.maxYear}.`,
    };
    errors.push(err);
    fieldErrors.year = err.message;
  }

  const parsedCopies = parseStrictInteger(rawInput.copies);
  if (parsedCopies === null) {
    const err = {
      field: 'copies',
      code: 'ERR_VALIDATION_TYPE',
      message: `Copy count must be a whole integer between 1 and ${safeConfig.maxCopies}.`,
    };
    errors.push(err);
    fieldErrors.copies = err.message;
  } else if (parsedCopies < 1 || parsedCopies > safeConfig.maxCopies) {
    const err = {
      field: 'copies',
      code: 'ERR_VALIDATION_RANGE',
      message: `Copy count (${parsedCopies}) must be between 1 and ${safeConfig.maxCopies}.`,
    };
    errors.push(err);
    fieldErrors.copies = err.message;
  }

  if (errors.length > 0) {
    return {
      valid: false,
      data: null,
      errors,
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      title: titleCheck.value,
      author: authorCheck.value,
      section: sectionCheck.value,
      year: parsedYear,
      copies: parsedCopies,
      availableCopies: parsedCopies,
    },
    errors: [],
    fieldErrors: {},
  };
}

/**
 * Safely validates a real-time search query without throwing on wrong types.
 */
export function validateSearchQuery(rawQuery) {
  if (rawQuery === undefined || rawQuery === '') {
    return { valid: true, query: '', error: null };
  }
  if (typeof rawQuery !== 'string') {
    const receivedType = Array.isArray(rawQuery)
      ? 'array'
      : rawQuery === null
        ? 'null'
        : typeof rawQuery;
    return {
      valid: false,
      query: '',
      error: {
        code: 'ERR_SEARCH_TYPE',
        message: `Search query must be a string (received ${receivedType}).`,
      },
    };
  }
  return {
    valid: true,
    query: rawQuery.trim().slice(0, 200),
    error: null,
  };
}

/**
 * Validates whether a book record can fulfill a borrow request.
 */
export function validateBorrowAction(book) {
  if (!isPlainObject(book)) {
    return {
      valid: false,
      code: 'ERR_CIRCULATION_INVALID_RECORD',
      message: 'Cannot borrow from an invalid catalog record.',
    };
  }
  const available = parseStrictInteger(book.availableCopies);
  const total = parseStrictInteger(book.copies);
  if (available === null || total === null || total < 1) {
    return {
      valid: false,
      code: 'ERR_CIRCULATION_CORRUPT_COUNTS',
      message: `Copy inventory for "${book.title || 'Unknown'}" is malformed.`,
    };
  }
  if (available <= 0) {
    return {
      valid: false,
      code: 'ERR_CIRCULATION_UNAVAILABLE',
      message: `No copies of "${book.title || 'this book'}" are currently available to borrow.`,
    };
  }
  return { valid: true, code: null, message: '' };
}

/**
 * Validates whether a book record can fulfill a return request.
 */
export function validateReturnAction(book) {
  if (!isPlainObject(book)) {
    return {
      valid: false,
      code: 'ERR_CIRCULATION_INVALID_RECORD',
      message: 'Cannot return to an invalid catalog record.',
    };
  }
  const available = parseStrictInteger(book.availableCopies);
  const total = parseStrictInteger(book.copies);
  if (available === null || total === null || total < 1) {
    return {
      valid: false,
      code: 'ERR_CIRCULATION_CORRUPT_COUNTS',
      message: `Copy inventory for "${book.title || 'Unknown'}" is malformed.`,
    };
  }
  if (available >= total) {
    return {
      valid: false,
      code: 'ERR_CIRCULATION_FULL_SHELF',
      message: `All ${total} copies of "${book.title || 'this book'}" are already checked in.`,
    };
  }
  return { valid: true, code: null, message: '' };
}
