'use strict';

const BASE_SELECT = `
  SELECT t.*,
         b.batch_code, b.product_name, b.quantity, b.unit, b.status AS batch_status, b.public_trace_id,
         fu.full_name AS from_name, fu.organization_name AS from_org, fu.role AS from_role, fu.location AS from_location,
         tu.full_name AS to_name, tu.organization_name AS to_org, tu.role AS to_role, tu.location AS to_location
    FROM custody_transfers t
    JOIN batches b ON b.id = t.batch_id
    JOIN users fu ON fu.id = t.from_user_id
    JOIN users tu ON tu.id = t.to_user_id`;

function toTransfer(row) {
  if (!row) return null;
  return {
    id: row.id,
    batchId: row.batch_id,
    status: row.status,
    note: row.note,
    responseNote: row.response_note,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
    batch: row.batch_code
      ? {
        id: row.batch_id,
        batchCode: row.batch_code,
        productName: row.product_name,
        quantity: row.quantity,
        unit: row.unit,
        status: row.batch_status,
        publicTraceId: row.public_trace_id,
      }
      : undefined,
    from: {
      id: row.from_user_id, fullName: row.from_name, organizationName: row.from_org, role: row.from_role, location: row.from_location,
    },
    to: {
      id: row.to_user_id, fullName: row.to_name, organizationName: row.to_org, role: row.to_role, location: row.to_location,
    },
  };
}

async function insert(db, { batchId, fromUserId, toUserId, note }) {
  const { rows } = await db.query(
    `INSERT INTO custody_transfers (batch_id, from_user_id, to_user_id, note)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [batchId, fromUserId, toUserId, note],
  );
  return rows[0];
}

async function findRawForUpdate(db, id) {
  const { rows } = await db.query('SELECT * FROM custody_transfers WHERE id = $1 FOR UPDATE', [id]);
  return rows[0] || null;
}

async function findById(db, id) {
  const { rows } = await db.query(`${BASE_SELECT} WHERE t.id = $1`, [id]);
  return toTransfer(rows[0]);
}

async function findPendingForBatch(db, batchId) {
  const { rows } = await db.query(
    "SELECT * FROM custody_transfers WHERE batch_id = $1 AND status = 'PENDING'",
    [batchId],
  );
  return rows[0] || null;
}

async function respond(db, id, { status, responseNote }) {
  const { rows } = await db.query(
    `UPDATE custody_transfers SET status = $2, response_note = $3, responded_at = now()
      WHERE id = $1 AND status = 'PENDING' RETURNING *`,
    [id, status, responseNote],
  );
  return rows[0] || null;
}

async function countPendingInvolving(db, userId) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM custody_transfers
      WHERE status = 'PENDING' AND (from_user_id = $1 OR to_user_id = $1)`,
    [userId],
  );
  return rows[0].n;
}

/**
 * direction: 'incoming' (to me), 'outgoing' (from me), 'all' (either). Admin: no user filter.
 */
async function list(db, { userId, isAdmin, direction = 'all', status, batchId, q, limit, offset }) {
  const where = [];
  const params = [];
  const p = (value) => { params.push(value); return `$${params.length}`; };
  if (!isAdmin) {
    const me = p(userId);
    if (direction === 'incoming') where.push(`t.to_user_id = ${me}`);
    else if (direction === 'outgoing') where.push(`t.from_user_id = ${me}`);
    else where.push(`(t.to_user_id = ${me} OR t.from_user_id = ${me})`);
  }
  if (status) where.push(`t.status = ${p(status)}`);
  if (batchId) where.push(`t.batch_id = ${p(batchId)}`);
  if (q) {
    const term = p(`%${q}%`);
    where.push(`(b.batch_code ILIKE ${term} OR b.product_name ILIKE ${term} OR fu.organization_name ILIKE ${term}
      OR tu.organization_name ILIKE ${term} OR fu.full_name ILIKE ${term} OR tu.full_name ILIKE ${term})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await db.query(
    `SELECT count(*)::int AS n FROM custody_transfers t
       JOIN batches b ON b.id = t.batch_id
       JOIN users fu ON fu.id = t.from_user_id
       JOIN users tu ON tu.id = t.to_user_id ${whereSql}`,
    params,
  );
  const lim = p(limit);
  const off = p(offset);
  const { rows } = await db.query(
    `${BASE_SELECT} ${whereSql} ORDER BY t.created_at DESC LIMIT ${lim} OFFSET ${off}`,
    params,
  );
  return { items: rows.map(toTransfer), total: total.rows[0].n };
}

module.exports = {
  toTransfer, insert, findRawForUpdate, findById, findPendingForBatch, respond, countPendingInvolving, list,
};
