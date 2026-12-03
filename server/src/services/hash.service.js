'use strict';

const crypto = require('crypto');
const { canonicalize } = require('../utils/canonicalJson');

/** The previous_hash value used by the first (genesis) event of every batch chain. */
const GENESIS_HASH = '0'.repeat(64);

function sha256Hex(input) {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function toIso(timestamp) {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) throw new TypeError('Invalid event timestamp');
  return date.toISOString(); // millisecond precision, UTC, e.g. 2026-12-01T10:15:30.123Z
}

/**
 * Build the exact object that is hashed for a custody event.
 * Field list follows Section 9 of the proposal: batch identifier, sequence
 * number, event type, actor, previous/new custodian, transfer identifier,
 * event data, event timestamp and previous event hash.
 *
 * Accepts either camelCase service objects or snake_case database rows.
 */
function buildHashPayload(event) {
  const pick = (camel, snake) => (event[camel] !== undefined ? event[camel] : event[snake]);
  return {
    batchId: pick('batchId', 'batch_id'),
    sequenceNo: Number(pick('sequenceNo', 'sequence_no')),
    eventType: pick('eventType', 'event_type'),
    actorId: pick('actorId', 'actor_id'),
    previousCustodianId: pick('previousCustodianId', 'previous_custodian_id') ?? null,
    newCustodianId: pick('newCustodianId', 'new_custodian_id') ?? null,
    transferId: pick('transferId', 'transfer_id') ?? null,
    eventData: pick('eventData', 'event_data') ?? {},
    eventTimestamp: toIso(pick('eventTimestamp', 'event_timestamp')),
    previousHash: pick('previousHash', 'previous_hash'),
  };
}

/** SHA-256 (hex) of the canonical serialisation of the event payload. */
function computeEventHash(event) {
  return sha256Hex(canonicalize(buildHashPayload(event)));
}

module.exports = { GENESIS_HASH, sha256Hex, buildHashPayload, computeEventHash, toIso };
