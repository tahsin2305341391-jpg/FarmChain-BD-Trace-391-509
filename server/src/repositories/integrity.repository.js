'use strict';

function toCheck(row) {
  return {
    id: Number(row.id),
    batchId: row.batch_id,
    batchCode: row.batch_code,
    productName: row.product_name,
    result: row.result,
    eventsChecked: row.events_checked,
    issues: row.issues,
    source: row.source,
    checkedBy: row.checked_by ? { id: row.checked_by, fullName: row.checker_name } : null,
    checkedAt: row.checked_at,
  };
}

async function insert(db, { batchId, result, eventsChecked, issues, source, checkedBy }) {
  await db.query(
    `INSERT INTO integrity_checks (batch_id, result, events_checked, issues, source, checked_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [batchId, result, eventsChecked, JSON.stringify(issues || []), source, checkedBy || null],
  );
}

/** True when a FAIL from this source was already stored for the batch within `minutes`. */
async function hasRecentFailure(db, batchId, source, minutes) {
  const { rows } = await db.query(
    `SELECT 1 FROM integrity_checks
      WHERE batch_id = $1 AND source = $2 AND result = 'FAIL'
        AND checked_at > now() - make_interval(mins => $3)
      LIMIT 1`,
    [batchId, source, minutes],
  );
  return rows.length > 0;
}

async function list(db, { result, batchId, limit, offset }) {
  const where = [];
  const params = [];
  if (result) { params.push(result); where.push(`ic.result = $${params.length}`); }
  if (batchId) { params.push(batchId); where.push(`ic.batch_id = $${params.length}`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await db.query(`SELECT count(*)::int AS n FROM integrity_checks ic ${whereSql}`, params);
  params.push(limit, offset);
  const { rows } = await db.query(
    `SELECT ic.*, b.batch_code, b.product_name, u.full_name AS checker_name
       FROM integrity_checks ic
       JOIN batches b ON b.id = ic.batch_id
       LEFT JOIN users u ON u.id = ic.checked_by
       ${whereSql}
      ORDER BY ic.checked_at DESC, ic.id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { items: rows.map(toCheck), total: total.rows[0].n };
}

/** Latest verification result per batch, summarised. */
async function latestSummary(db) {
  const { rows } = await db.query(
    `SELECT
        count(*) FILTER (WHERE result = 'PASS')::int AS pass,
        count(*) FILTER (WHERE result = 'FAIL')::int AS fail,
        max(checked_at) AS last_checked_at
       FROM (
         SELECT DISTINCT ON (batch_id) batch_id, result, checked_at
           FROM integrity_checks ORDER BY batch_id, checked_at DESC, id DESC
       ) latest`,
  );
  return { pass: rows[0].pass, fail: rows[0].fail, lastCheckedAt: rows[0].last_checked_at };
}

module.exports = { insert, hasRecentFailure, list, latestSummary };
