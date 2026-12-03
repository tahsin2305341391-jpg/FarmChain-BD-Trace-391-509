'use strict';

/**
 * Deterministic ("canonical") JSON serialisation used before hashing.
 *
 * Plain JSON.stringify depends on object key insertion order, so the same
 * logical data could produce different strings (and different hashes).
 * This serializer:
 *   - sorts object keys lexicographically at every depth,
 *   - converts `undefined` values inside objects to omitted keys and inside arrays to null,
 *   - serialises Date objects as ISO-8601 strings,
 *   - rejects non-finite numbers (NaN / Infinity) which JSON cannot represent.
 */
function canonicalize(value) {
  if (value === null || value === undefined) return 'null';
  if (value instanceof Date) return JSON.stringify(value.toISOString());

  switch (typeof value) {
    case 'string':
    case 'boolean':
      return JSON.stringify(value);
    case 'number':
      if (!Number.isFinite(value)) throw new TypeError('Cannot canonicalize a non-finite number');
      return JSON.stringify(value);
    case 'bigint':
      return JSON.stringify(value.toString());
    case 'object':
      if (Array.isArray(value)) {
        return `[${value.map((item) => canonicalize(item)).join(',')}]`;
      }
      return `{${Object.keys(value)
        .filter((key) => value[key] !== undefined)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`)
        .join(',')}}`;
    default:
      throw new TypeError(`Cannot canonicalize value of type ${typeof value}`);
  }
}

module.exports = { canonicalize };
