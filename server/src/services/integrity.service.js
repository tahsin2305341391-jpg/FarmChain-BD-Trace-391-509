'use strict';

const { pool } = require('../config/db');
const chain = require('./chain.service');
const integrityRepo = require('../repositories/integrity.repository');
const audit = require('./audit.service');

// A failing batch viewed repeatedly by the public is recorded at most once per window.
const PUBLIC_FAIL_DEDUP_MINUTES = 10;

/**
 * Verify one batch and store the result.
 * source: 'ADMIN' | 'USER' | 'PUBLIC'. Public verifications are only stored
 * when they FAIL (and at most once per batch every 10 minutes), so anonymous
 * traffic cannot flood the table while administrators still see every
 * detected problem.
 */
async function verifyBatch(batchId, { source, userId = null } = {}) {
  const result = await chain.verifyBatchChain(pool, batchId);
  let store = source !== 'PUBLIC' || result.result === 'FAIL';
  if (store && source === 'PUBLIC') {
    store = !(await integrityRepo.hasRecentFailure(pool, batchId, 'PUBLIC', PUBLIC_FAIL_DEDUP_MINUTES));
  }
  if (store) {
    await integrityRepo.insert(pool, {
      batchId,
      result: result.result,
      eventsChecked: result.eventsChecked,
      issues: result.issues,
      source,
      checkedBy: userId,
    });
  }
  return result;
}

/** Verify every batch in the system (administrator monitoring). */
async function verifyAll(admin, ip) {
  const { rows } = await pool.query('SELECT id, batch_code, product_name FROM batches ORDER BY created_at ASC');
  const failed = [];
  let pass = 0;
  for (const row of rows) {
    // Sequential on purpose: keeps DB load predictable for the project workload.
    // eslint-disable-next-line no-await-in-loop
    const result = await verifyBatch(row.id, { source: 'ADMIN', userId: admin.id });
    if (result.result === 'PASS') pass += 1;
    else failed.push({ batchId: row.id, batchCode: row.batch_code, productName: row.product_name, issues: result.issues });
  }
  const summary = {
    totalBatches: rows.length,
    passed: pass,
    failed: failed.length,
    failedBatches: failed,
    verifiedAt: new Date().toISOString(),
    disclaimer: chain.INTEGRITY_DISCLAIMER,
  };
  await audit.record(pool, {
    actorId: admin.id, action: 'INTEGRITY_VERIFY_ALL', entityType: 'SYSTEM',
    details: { totalBatches: rows.length, passed: pass, failed: failed.length }, ipAddress: ip,
  });
  return summary;
}

async function listChecks(filters) {
  return integrityRepo.list(pool, filters);
}

module.exports = { verifyBatch, verifyAll, listChecks };
