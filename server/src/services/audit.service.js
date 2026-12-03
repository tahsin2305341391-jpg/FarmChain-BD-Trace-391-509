'use strict';

const auditRepo = require('../repositories/audit.repository');
const { pool } = require('../config/db');

/**
 * Record a system activity. Pass the transaction client as `db` when the
 * activity is part of a transaction, so the log is committed or rolled back
 * together with the change it describes.
 */
async function record(db, entry) {
  await auditRepo.insert(db || pool, entry);
}

/** Fire-and-forget variant for events outside a transaction (e.g. failed logins). Never throws. */
function recordSafe(entry) {
  auditRepo.insert(pool, entry).catch((err) => console.error('[audit] failed to record activity:', err.message));
}

module.exports = { record, recordSafe };
