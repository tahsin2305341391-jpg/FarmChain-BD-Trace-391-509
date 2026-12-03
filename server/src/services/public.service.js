'use strict';

/**
 * Public (no-login) consumer traceability.
 * Only non-sensitive information is returned: no emails, phone numbers,
 * internal user IDs, password data or authentication material.
 */
const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const batchRepo = require('../repositories/batch.repository');
const eventRepo = require('../repositories/event.repository');
const integrity = require('./integrity.service');
const { toTimelineEntry } = require('./timeline.presenter');

const TRACE_ID_RE = /^[A-Za-z0-9_-]{12,32}$/;

async function findBatch(traceId) {
  if (!TRACE_ID_RE.test(traceId || '')) throw ApiError.notFound('No product was found for this traceability code.');
  const batch = await batchRepo.findByPublicTraceId(pool, traceId);
  if (!batch) throw ApiError.notFound('No product was found for this traceability code.');
  return batch;
}

function publicVerification(v) {
  return {
    result: v.result,
    message: v.message,
    eventsChecked: v.eventsChecked,
    checks: v.checks,
    issues: v.issues.map(({ code, message, sequenceNo }) => ({ code, message, sequenceNo })),
    headHash: v.storedHeadHash,
    verifiedAt: v.verifiedAt,
    disclaimer: v.disclaimer,
  };
}

async function getTrace(traceId) {
  const batch = await findBatch(traceId);
  const [rows, verification] = await Promise.all([
    eventRepo.findTimelineByBatch(pool, batch.id),
    integrity.verifyBatch(batch.id, { source: 'PUBLIC' }),
  ]);
  const farmer = batch.farmer;
  const custodian = batch.currentCustodian;
  return {
    product: {
      batchCode: batch.batchCode,
      publicTraceId: batch.publicTraceId,
      productName: batch.productName,
      category: batch.category,
      variety: batch.variety,
      quantity: batch.quantity,
      unit: batch.unit,
      harvestDate: batch.harvestDate,
      originFarm: batch.originFarm,
      originLocation: batch.originLocation,
      status: batch.status,
      availabilityStatus: batch.availabilityStatus,
      availableQuantity: batch.availableQuantity,
      registeredAt: batch.createdAt,
    },
    farmer: { name: farmer.organizationName || farmer.fullName, location: farmer.location || null },
    currentHolder: {
      name: custodian.organizationName || custodian.fullName,
      role: custodian.role,
      location: custodian.location || null,
    },
    timeline: rows.map((row) => toTimelineEntry(row, { isPublic: true })),
    verification: publicVerification(verification),
  };
}

async function verify(traceId) {
  const batch = await findBatch(traceId);
  const verification = await integrity.verifyBatch(batch.id, { source: 'PUBLIC' });
  return { batchCode: batch.batchCode, ...publicVerification(verification) };
}

/** Aggregate counts for the landing page (real data, no personal information). */
async function getStats() {
  const { rows } = await pool.query(`
    SELECT
      (SELECT count(*) FROM batches)::int AS batches,
      (SELECT count(*) FROM custody_events)::int AS events,
      (SELECT count(*) FROM users WHERE role = 'FARMER' AND status = 'ACTIVE')::int AS farmers,
      (SELECT count(*) FROM users WHERE role IN ('DISTRIBUTOR', 'RETAILER') AND status = 'ACTIVE')::int AS partners,
      (SELECT count(*) FROM custody_transfers WHERE status = 'ACCEPTED')::int AS transfers`);
  return rows[0];
}

module.exports = { getTrace, verify, getStats };
