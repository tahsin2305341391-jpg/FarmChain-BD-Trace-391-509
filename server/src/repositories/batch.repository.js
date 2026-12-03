'use strict';

const BASE_SELECT = `
  SELECT b.*,
         f.full_name AS farmer_name, f.organization_name AS farmer_org, f.location AS farmer_location,
         c.full_name AS custodian_name, c.organization_name AS custodian_org, c.role AS custodian_role,
         c.location AS custodian_location,
         pt.id AS pending_transfer_id, pt.from_user_id AS pending_from_user_id,
         pt.to_user_id AS pending_to_user_id, pt.created_at AS pending_created_at,
         pu.full_name AS pending_to_name, pu.organization_name AS pending_to_org, pu.role AS pending_to_role
    FROM batches b
    JOIN users f ON f.id = b.farmer_id
    JOIN users c ON c.id = b.current_custodian_id
    LEFT JOIN custody_transfers pt ON pt.batch_id = b.id AND pt.status = 'PENDING'
    LEFT JOIN users pu ON pu.id = pt.to_user_id`;

function toBatch(row) {
  if (!row) return null;
  return {
    id: row.id,
    batchCode: row.batch_code,
    publicTraceId: row.public_trace_id,
    productId: row.product_id,
    productName: row.product_name,
    category: row.category,
    variety: row.variety,
    quantity: row.quantity,
    unit: row.unit,
    harvestDate: row.harvest_date,
    originFarm: row.origin_farm,
    originLocation: row.origin_location,
    notes: row.notes,
    status: row.status,
    availabilityStatus: row.availability_status,
    availableQuantity: row.available_quantity,
    qrGeneratedAt: row.qr_generated_at,
    eventCount: row.event_count,
    chainHeadHash: row.chain_head_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    farmer: {
      id: row.farmer_id,
      fullName: row.farmer_name,
      organizationName: row.farmer_org,
      location: row.farmer_location,
    },
    currentCustodian: {
      id: row.current_custodian_id,
      fullName: row.custodian_name,
      organizationName: row.custodian_org,
      role: row.custodian_role,
      location: row.custodian_location,
    },
    pendingTransfer: row.pending_transfer_id
      ? {
        id: row.pending_transfer_id,
        fromUserId: row.pending_from_user_id,
        toUserId: row.pending_to_user_id,
        toName: row.pending_to_name,
        toOrganization: row.pending_to_org,
        toRole: row.pending_to_role,
        createdAt: row.pending_created_at,
      }
      : null,
  };
}

async function nextBatchCodeValue(db) {
  const { rows } = await db.query("SELECT nextval('batch_code_seq')::bigint AS v");
  return Number(rows[0].v);
}

async function insert(db, b) {
  const { rows } = await db.query(
    `INSERT INTO batches (batch_code, public_trace_id, product_id, farmer_id, current_custodian_id,
        product_name, category, variety, quantity, unit, harvest_date, origin_farm, origin_location, notes, status)
     VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'AT_FARM')
     RETURNING *`,
    [b.batchCode, b.publicTraceId, b.productId, b.farmerId, b.productName, b.category, b.variety,
      b.quantity, b.unit, b.harvestDate, b.originFarm, b.originLocation, b.notes],
  );
  return rows[0];
}

/** Raw batch row locked for the rest of the transaction (serialises chain writes). */
async function findRawForUpdate(db, id) {
  const { rows } = await db.query('SELECT * FROM batches WHERE id = $1 FOR UPDATE', [id]);
  return rows[0] || null;
}

async function findById(db, id) {
  const { rows } = await db.query(`${BASE_SELECT} WHERE b.id = $1`, [id]);
  return toBatch(rows[0]);
}

async function findByPublicTraceId(db, traceId) {
  const { rows } = await db.query(`${BASE_SELECT} WHERE b.public_trace_id = $1`, [traceId]);
  return toBatch(rows[0]);
}

async function updateDetails(db, id, d) {
  await db.query(
    `UPDATE batches SET quantity = $2, unit = $3, harvest_date = $4, origin_farm = $5,
            origin_location = $6, notes = $7
      WHERE id = $1`,
    [id, d.quantity, d.unit, d.harvestDate, d.originFarm, d.originLocation, d.notes],
  );
}

async function updateCustody(db, id, { custodianId, status, availabilityStatus, availableQuantity }) {
  await db.query(
    `UPDATE batches SET current_custodian_id = $2, status = $3, availability_status = $4, available_quantity = $5
      WHERE id = $1`,
    [id, custodianId, status, availabilityStatus, availableQuantity],
  );
}

async function updateAvailability(db, id, { availabilityStatus, availableQuantity }) {
  await db.query(
    'UPDATE batches SET availability_status = $2, available_quantity = $3 WHERE id = $1',
    [id, availabilityStatus, availableQuantity],
  );
}

async function markQrGenerated(db, id) {
  await db.query('UPDATE batches SET qr_generated_at = now() WHERE id = $1 AND qr_generated_at IS NULL', [id]);
}

/**
 * Whether a user is (or was) a participant of a batch: its farmer, current
 * custodian, or the sender/recipient of any transfer of that batch.
 */
async function isParticipant(db, batchId, userId) {
  const { rows } = await db.query(
    `SELECT EXISTS (
        SELECT 1 FROM batches b WHERE b.id = $1 AND (b.farmer_id = $2 OR b.current_custodian_id = $2)
     ) OR EXISTS (
        SELECT 1 FROM custody_transfers t WHERE t.batch_id = $1 AND (t.from_user_id = $2 OR t.to_user_id = $2)
     ) AS ok`,
    [batchId, userId],
  );
  return rows[0].ok;
}

/**
 * List batches visible to a user.
 * scope: 'current'  - batches the user currently holds
 *        'history'  - batches the user previously held or handled (accepted transfers)
 *        'all'      - both (default); for FARMER this means every batch they registered
 *        admin      - every batch (pass isAdmin)
 */
async function list(db, { userId, role, isAdmin, scope = 'all', status, availability, q, limit, offset }) {
  const where = [];
  const params = [];
  const p = (value) => { params.push(value); return `$${params.length}`; };

  if (!isAdmin) {
    const me = p(userId);
    const involved = `EXISTS (SELECT 1 FROM custody_transfers t WHERE t.batch_id = b.id
                        AND t.status = 'ACCEPTED' AND (t.to_user_id = ${me} OR t.from_user_id = ${me}))`;
    if (scope === 'current') {
      where.push(`b.current_custodian_id = ${me}`);
    } else if (scope === 'history') {
      where.push(`b.current_custodian_id <> ${me}`);
      where.push(role === 'FARMER' ? `b.farmer_id = ${me}` : involved);
    } else if (role === 'FARMER') {
      where.push(`b.farmer_id = ${me}`);
    } else {
      where.push(`(b.current_custodian_id = ${me} OR ${involved})`);
    }
  }
  if (status) where.push(`b.status = ${p(status)}`);
  if (availability) where.push(`b.availability_status = ${p(availability)}`);
  if (q) {
    const term = p(`%${q}%`);
    where.push(`(b.batch_code ILIKE ${term} OR b.product_name ILIKE ${term} OR b.category ILIKE ${term}
      OR b.origin_location ILIKE ${term} OR b.origin_farm ILIKE ${term})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await db.query(`SELECT count(*)::int AS n FROM batches b ${whereSql}`, params);
  const lim = p(limit);
  const off = p(offset);
  const { rows } = await db.query(
    `${BASE_SELECT} ${whereSql} ORDER BY b.created_at DESC LIMIT ${lim} OFFSET ${off}`,
    params,
  );
  return { items: rows.map(toBatch), total: total.rows[0].n };
}

module.exports = {
  toBatch,
  nextBatchCodeValue,
  insert,
  findRawForUpdate,
  findById,
  findByPublicTraceId,
  updateDetails,
  updateCustody,
  updateAvailability,
  markQrGenerated,
  isParticipant,
  list,
};
