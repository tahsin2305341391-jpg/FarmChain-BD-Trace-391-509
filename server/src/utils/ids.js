'use strict';

const crypto = require('crypto');

/** Human-readable batch code, e.g. FCT-2026-000042, derived from a DB sequence. */
function formatBatchCode(sequenceValue, date = new Date()) {
  return `FCT-${date.getUTCFullYear()}-${String(sequenceValue).padStart(6, '0')}`;
}

/**
 * Non-guessable public traceability identifier (URL-safe, 16 chars,
 * 96 bits of randomness). This is what QR codes encode, so consumers can
 * look up a batch without exposing internal UUIDs or enabling enumeration.
 */
function generatePublicTraceId() {
  return crypto.randomBytes(12).toString('base64url');
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isUuid = (value) => typeof value === 'string' && UUID_RE.test(value);

module.exports = { formatBatchCode, generatePublicTraceId, isUuid };
