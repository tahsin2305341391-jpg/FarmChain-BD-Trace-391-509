'use strict';

/**
 * TAMPERING DEMONSTRATION (development only).
 *
 * Simulates an attacker with direct database access who edits a historical
 * custody record, then shows that hash-chain verification detects it.
 *
 *   npm run tamper-demo -- FCT-2026-000001            # tamper with event #1
 *   npm run tamper-demo -- FCT-2026-000001 --restore  # put the original back
 *
 * The original value is saved to .tamper-backup.json (git-ignored) so the
 * change can be reverted after the demonstration.
 */
const fs = require('fs');
const path = require('path');
const config = require('../config/env');
const { pool, withTransaction } = require('../config/db');
const { verifyBatchChain } = require('../services/chain.service');

const BACKUP = path.resolve(__dirname, '../../.tamper-backup.json');

async function setEventData(client, eventId, data) {
  // The append-only trigger blocks UPDATEs, exactly as in normal operation.
  // An attacker with owner/superuser rights could disable it - which we simulate here.
  await client.query('ALTER TABLE custody_events DISABLE TRIGGER custody_events_append_only');
  await client.query('UPDATE custody_events SET event_data = $2 WHERE id = $1', [eventId, JSON.stringify(data)]);
  await client.query('ALTER TABLE custody_events ENABLE TRIGGER custody_events_append_only');
}

async function main() {
  if (config.isProduction) throw new Error('The tamper demonstration cannot run in production.');
  const batchCode = process.argv[2];
  const restore = process.argv.includes('--restore');
  if (!batchCode) throw new Error('Usage: npm run tamper-demo -- <BATCH_CODE> [--restore]');

  const { rows } = await pool.query('SELECT id FROM batches WHERE batch_code = $1', [batchCode]);
  if (!rows.length) throw new Error(`Batch ${batchCode} not found.`);
  const batchId = rows[0].id;

  if (restore) {
    if (!fs.existsSync(BACKUP)) throw new Error('No backup found; nothing to restore.');
    const backup = JSON.parse(fs.readFileSync(BACKUP, 'utf8'));
    if (backup.batchId !== batchId) throw new Error('Backup belongs to a different batch.');
    await withTransaction((client) => setEventData(client, backup.eventId, backup.eventData));
    fs.unlinkSync(BACKUP);
    console.log('Original event data restored.');
  } else {
    const ev = await pool.query(
      'SELECT id, event_data FROM custody_events WHERE batch_id = $1 AND sequence_no = 1',
      [batchId],
    );
    const original = ev.rows[0];
    fs.writeFileSync(BACKUP, JSON.stringify({ batchId, eventId: original.id, eventData: original.event_data }, null, 2));
    const forged = JSON.parse(JSON.stringify(original.event_data));
    forged.batch.originLocation = 'FORGED ORIGIN - Premium Imported';
    await withTransaction((client) => setEventData(client, original.id, forged));
    console.log(`Event #1 of ${batchCode} was modified directly in the database (origin location forged).`);
  }

  const result = await verifyBatchChain(pool, batchId);
  console.log(`\nIntegrity verification: ${result.result}`);
  console.log(result.message);
  for (const issue of result.issues) console.log(`  - [${issue.code}] ${issue.message}`);
}

main()
  .then(() => pool.end())
  .catch((err) => {
    console.error(`tamper-demo failed: ${err.message}`);
    pool.end().finally(() => process.exit(1));
  });
