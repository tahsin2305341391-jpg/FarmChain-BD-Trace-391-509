'use strict';

/**
 * Hash-linked custody chain: appending events and verifying integrity.
 *
 * IMPORTANT: hash-linked records support detection of unauthorised changes
 * to STORED records. They do not prove physical product authenticity or the
 * accuracy of information originally entered by users.
 */
const ApiError = require('../utils/ApiError');
const { toDecimalString } = require('../utils/format');
const { GENESIS_HASH, computeEventHash } = require('./hash.service');
const eventRepo = require('../repositories/event.repository');

const INTEGRITY_DISCLAIMER =
  'Hash-chain verification detects modification of stored custody records. ' +
  'It does not independently prove physical product authenticity or the accuracy of information originally entered.';

/**
 * Append a new event to a batch's hash chain.
 *
 * MUST be called inside a transaction, with `batch` being a row previously
 * locked using SELECT ... FOR UPDATE. The in-memory `batch` object is updated
 * so several events can be appended within the same transaction.
 */
async function appendEvent(client, batch, {
  eventType, actorId, previousCustodianId = null, newCustodianId = null, transferId = null, eventData = {},
}) {
  const sequenceNo = Number(batch.event_count) + 1;
  const previousHash = batch.chain_head_hash || GENESIS_HASH;
  const eventTimestamp = new Date(); // JS dates have millisecond precision == TIMESTAMPTZ(3)

  const draft = {
    batchId: batch.id,
    sequenceNo,
    eventType,
    actorId,
    previousCustodianId,
    newCustodianId,
    transferId,
    eventData,
    eventTimestamp,
    previousHash,
  };
  const eventHash = computeEventHash(draft);

  const event = await eventRepo.insert(client, { ...draft, eventHash });

  // Advance the chain head. The event_count guard protects against any
  // concurrent writer that bypassed the row lock.
  const updated = await client.query(
    `UPDATE batches SET event_count = $2, chain_head_hash = $3
      WHERE id = $1 AND event_count = $4`,
    [batch.id, sequenceNo, eventHash, sequenceNo - 1],
  );
  if (updated.rowCount !== 1) {
    throw ApiError.conflict('The batch was modified concurrently. Please retry.');
  }

  batch.event_count = sequenceNo;
  batch.chain_head_hash = eventHash;
  return event;
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

const SNAPSHOT_FIELDS = [
  ['batchCode', 'batch_code'],
  ['publicTraceId', 'public_trace_id'],
  ['productId', 'product_id'],
  ['farmerId', 'farmer_id'],
  ['productName', 'product_name'],
  ['category', 'category'],
  ['variety', 'variety'],
  ['quantity', 'quantity'],
  ['unit', 'unit'],
  ['harvestDate', 'harvest_date'],
  ['originFarm', 'origin_farm'],
  ['originLocation', 'origin_location'],
  ['notes', 'notes'],
];

function normaliseField(key, value) {
  if (value === undefined || value === null || value === '') return null;
  if (key === 'quantity' || key === 'availableQuantity') return toDecimalString(value);
  return String(value);
}

/**
 * Derive the state the batch row SHOULD have, purely from the event chain.
 * Used to detect direct edits of the batches table (e.g. a changed origin or custodian).
 */
function deriveStateFromEvents(events) {
  const state = { snapshot: null, custodianId: null, status: null, availabilityStatus: null, availableQuantity: null };
  for (const ev of events) {
    const data = ev.event_data || {};
    switch (ev.event_type) {
      case 'BATCH_REGISTERED':
        state.snapshot = data.batch || null;
        state.custodianId = ev.new_custodian_id;
        state.status = 'AT_FARM';
        break;
      case 'BATCH_UPDATED':
        state.snapshot = data.batch || state.snapshot;
        break;
      case 'TRANSFER_ACCEPTED':
        state.custodianId = ev.new_custodian_id;
        state.status = data.batchStatus || state.status;
        state.availabilityStatus = data.availabilityStatus ?? null;
        state.availableQuantity = data.availableQuantity ?? null;
        break;
      case 'AVAILABILITY_UPDATED':
        state.availabilityStatus = data.availabilityStatus ?? null;
        state.availableQuantity = data.availableQuantity ?? null;
        break;
      default:
        break;
    }
  }
  return state;
}

/**
 * Pure verification of a batch row + its events (no database access) so it
 * can be unit-tested directly. Implements the six steps of Section 9 of the
 * proposal plus a record-consistency check against the batches table.
 */
function verifyChainData(batch, events) {
  const issues = [];
  const addIssue = (code, message, sequenceNo = null) => issues.push({ code, message, sequenceNo });

  // Step 1 - chronological order (by sequence number).
  const ordered = [...events].sort((a, b) => Number(a.sequence_no) - Number(b.sequence_no) || Number(a.id) - Number(b.id));
  const orderIssuesBefore = issues.length;
  for (let i = 1; i < ordered.length; i += 1) {
    if (new Date(ordered[i].event_timestamp) < new Date(ordered[i - 1].event_timestamp)) {
      addIssue('TIMESTAMP_ORDER', `Event #${ordered[i].sequence_no} has a timestamp earlier than the previous event.`, Number(ordered[i].sequence_no));
    }
  }
  if (ordered.length === 0) addIssue('NO_EVENTS', 'No custody events exist for this batch.');
  const step1 = issues.length === orderIssuesBefore;

  // Step 2 - sequence numbers must be exactly 1..n with no gaps or duplicates.
  const seqBefore = issues.length;
  ordered.forEach((ev, idx) => {
    const expected = idx + 1;
    if (Number(ev.sequence_no) !== expected) {
      addIssue('SEQUENCE_MISMATCH', `Expected sequence #${expected} but found #${ev.sequence_no} (missing, duplicated or re-ordered event).`, Number(ev.sequence_no));
    }
  });
  const step2 = issues.length === seqBefore;

  // Step 3 - previous_hash must reference the stored hash of the previous event.
  const linkBefore = issues.length;
  ordered.forEach((ev, idx) => {
    const expectedPrev = idx === 0 ? GENESIS_HASH : ordered[idx - 1].event_hash;
    if (ev.previous_hash !== expectedPrev) {
      addIssue('BROKEN_LINK', idx === 0
        ? `Event #${ev.sequence_no} does not start from the genesis hash.`
        : `Event #${ev.sequence_no} does not reference the hash of event #${ordered[idx - 1].sequence_no}.`, Number(ev.sequence_no));
    }
  });
  const step3 = issues.length === linkBefore;

  // Steps 4 & 5 - recalculate each hash and compare with the stored hash.
  const hashBefore = issues.length;
  const recalculated = ordered.map((ev) => {
    const calculated = computeEventHash(ev);
    if (calculated !== ev.event_hash) {
      addIssue('HASH_MISMATCH', `Event #${ev.sequence_no} content does not match its stored SHA-256 hash (the record was modified).`, Number(ev.sequence_no));
    }
    return { sequenceNo: Number(ev.sequence_no), storedHash: ev.event_hash, calculatedHash: calculated, valid: calculated === ev.event_hash };
  });
  const step45 = issues.length === hashBefore;

  // Step 6 - final batch hash and event count must match the last event.
  const headBefore = issues.length;
  const last = ordered[ordered.length - 1];
  if (Number(batch.event_count) !== ordered.length) {
    addIssue('EVENT_COUNT_MISMATCH', `Batch records ${batch.event_count} event(s) but ${ordered.length} were found.`);
  }
  if (last && batch.chain_head_hash !== last.event_hash) {
    addIssue('HEAD_HASH_MISMATCH', 'The batch\'s final chain hash does not match the hash of the last event.');
  }
  const step6 = issues.length === headBefore;

  // Step 7 - the current batch record must agree with what the chain says.
  const recBefore = issues.length;
  const derived = deriveStateFromEvents(ordered);
  if (derived.snapshot) {
    for (const [key, column] of SNAPSHOT_FIELDS) {
      if (normaliseField(key, derived.snapshot[key]) !== normaliseField(key, batch[column])) {
        addIssue('RECORD_MISMATCH', `Batch field "${column}" differs from the value recorded in the hash chain.`);
      }
    }
  }
  if (ordered.length) {
    if (derived.custodianId !== batch.current_custodian_id) {
      addIssue('CUSTODIAN_MISMATCH', 'The current custodian differs from the custodian established by the hash chain.');
    }
    if (derived.status && derived.status !== batch.status) {
      addIssue('STATUS_MISMATCH', 'The batch status differs from the status established by the hash chain.');
    }
    if (normaliseField('availabilityStatus', derived.availabilityStatus) !== normaliseField('availabilityStatus', batch.availability_status)
      || normaliseField('availableQuantity', derived.availableQuantity) !== normaliseField('availableQuantity', batch.available_quantity)) {
      addIssue('AVAILABILITY_MISMATCH', 'Product availability differs from the value recorded in the hash chain.');
    }
  }
  const step7 = issues.length === recBefore;

  const result = issues.length === 0 ? 'PASS' : 'FAIL';
  return {
    result,
    batchId: batch.id,
    eventsChecked: ordered.length,
    recordedEventCount: Number(batch.event_count),
    storedHeadHash: batch.chain_head_hash,
    calculatedHeadHash: recalculated.length ? recalculated[recalculated.length - 1].calculatedHash : null,
    verifiedAt: new Date().toISOString(),
    message: result === 'PASS'
      ? `All ${ordered.length} custody event(s) verified. The hash chain is intact and no tampering was detected.`
      : `Integrity verification failed: ${issues.length} issue(s) detected. Stored custody records may have been modified.`,
    checks: [
      { step: '1', name: 'Events retrieved in chronological order', passed: step1 },
      { step: '2', name: 'Sequence numbers are continuous', passed: step2 },
      { step: '3', name: 'Previous-hash references are valid', passed: step3 },
      { step: '4-5', name: 'Event hashes recalculated and match stored hashes', passed: step45 },
      { step: '6', name: 'Final chain hash and event count match', passed: step6 },
      { step: '7', name: 'Current batch record matches the chain', passed: step7 },
    ],
    issues,
    events: recalculated,
    disclaimer: INTEGRITY_DISCLAIMER,
  };
}

/** Load a batch and its events from the database and verify them. */
async function verifyBatchChain(db, batchId) {
  const { rows } = await db.query('SELECT * FROM batches WHERE id = $1', [batchId]);
  if (!rows.length) throw ApiError.notFound('Batch not found.');
  const events = await eventRepo.findByBatch(db, batchId);
  return verifyChainData(rows[0], events);
}

module.exports = {
  GENESIS_HASH, INTEGRITY_DISCLAIMER, appendEvent, verifyChainData, verifyBatchChain, deriveStateFromEvents,
};
