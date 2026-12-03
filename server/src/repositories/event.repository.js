'use strict';

async function insert(db, e) {
  const { rows } = await db.query(
    `INSERT INTO custody_events (batch_id, sequence_no, event_type, actor_id, previous_custodian_id,
        new_custodian_id, transfer_id, event_data, event_timestamp, previous_hash, event_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [e.batchId, e.sequenceNo, e.eventType, e.actorId, e.previousCustodianId, e.newCustodianId,
      e.transferId, JSON.stringify(e.eventData || {}), e.eventTimestamp, e.previousHash, e.eventHash],
  );
  return rows[0];
}

/** Raw rows exactly as stored - used for hash verification. */
async function findByBatch(db, batchId) {
  const { rows } = await db.query(
    'SELECT * FROM custody_events WHERE batch_id = $1 ORDER BY sequence_no ASC, id ASC',
    [batchId],
  );
  return rows;
}

/** Events joined with participant display information - used for timelines. */
async function findTimelineByBatch(db, batchId) {
  const { rows } = await db.query(
    `SELECT e.*,
            a.full_name AS actor_name, a.organization_name AS actor_org, a.role AS actor_role, a.location AS actor_location,
            pc.full_name AS prev_name, pc.organization_name AS prev_org, pc.role AS prev_role,
            nc.full_name AS new_name, nc.organization_name AS new_org, nc.role AS new_role, nc.location AS new_location,
            r.full_name AS recipient_name, r.organization_name AS recipient_org, r.role AS recipient_role
       FROM custody_events e
       JOIN users a ON a.id = e.actor_id
       LEFT JOIN users pc ON pc.id = e.previous_custodian_id
       LEFT JOIN users nc ON nc.id = e.new_custodian_id
       LEFT JOIN custody_transfers t ON t.id = e.transfer_id
       LEFT JOIN users r ON r.id = t.to_user_id
      WHERE e.batch_id = $1
      ORDER BY e.sequence_no ASC, e.id ASC`,
    [batchId],
  );
  return rows;
}

async function countAll(db) {
  const { rows } = await db.query('SELECT count(*)::int AS n FROM custody_events');
  return rows[0].n;
}

module.exports = { insert, findByBatch, findTimelineByBatch, countAll };
