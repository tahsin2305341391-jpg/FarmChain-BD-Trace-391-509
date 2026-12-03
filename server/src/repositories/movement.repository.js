'use strict';

function toMovement(row) {
  return {
    id: row.id,
    batchId: row.batch_id,
    custodyEventId: Number(row.custody_event_id),
    movementType: row.movement_type,
    location: row.location,
    note: row.note,
    recordedAt: row.recorded_at,
    recordedBy: row.recorder_name !== undefined
      ? { id: row.recorded_by, fullName: row.recorder_name, organizationName: row.recorder_org }
      : { id: row.recorded_by },
  };
}

async function insert(db, m) {
  const { rows } = await db.query(
    `INSERT INTO product_movements (batch_id, custody_event_id, recorded_by, movement_type, location, note, recorded_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [m.batchId, m.custodyEventId, m.recordedBy, m.movementType, m.location, m.note, m.recordedAt],
  );
  return toMovement(rows[0]);
}

async function listByBatch(db, batchId) {
  const { rows } = await db.query(
    `SELECT m.*, u.full_name AS recorder_name, u.organization_name AS recorder_org
       FROM product_movements m JOIN users u ON u.id = m.recorded_by
      WHERE m.batch_id = $1 ORDER BY m.recorded_at ASC`,
    [batchId],
  );
  return rows.map(toMovement);
}

module.exports = { toMovement, insert, listByBatch };
