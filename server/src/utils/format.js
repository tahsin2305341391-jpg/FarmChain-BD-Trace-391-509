'use strict';

/** Normalise a NUMERIC value (string | number) into a 2-decimal string, e.g. "120.50". */
function toDecimalString(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) throw new TypeError(`Invalid numeric value: ${value}`);
  return num.toFixed(2);
}

/** Trim a string; empty strings become null. */
function cleanString(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

/** Request client IP (respects trust proxy). */
function clientIp(req) {
  return (req.ip || req.socket?.remoteAddress || '').slice(0, 64) || null;
}

module.exports = { toDecimalString, cleanString, clientIp };
