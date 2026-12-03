'use strict';

function toLog(row) {
  return {
    id: Number(row.id),
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    details: row.details,
    ipAddress: row.ip_address,
    createdAt: row.created_at,
    actor: row.actor_id
      ? { id: row.actor_id, fullName: row.actor_name, email: row.actor_email, role: row.actor_role }
      : null,
  };
}

async function insert(db, { actorId, action, entityType, entityId, details, ipAddress }) {
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [actorId || null, action, entityType || null, entityId ? String(entityId) : null,
      JSON.stringify(details || {}), ipAddress || null],
  );
}

async function list(db, { action, actorId, entityType, q, from, to, limit, offset }) {
  const where = [];
  const params = [];
  const p = (value) => { params.push(value); return `$${params.length}`; };
  if (action) where.push(`l.action = ${p(action)}`);
  if (actorId) where.push(`l.actor_id = ${p(actorId)}`);
  if (entityType) where.push(`l.entity_type = ${p(entityType)}`);
  if (from) where.push(`l.created_at >= ${p(from)}`);
  if (to) where.push(`l.created_at <= ${p(to)}`);
  if (q) {
    const term = p(`%${q}%`);
    where.push(`(l.action ILIKE ${term} OR u.full_name ILIKE ${term} OR u.email ILIKE ${term} OR l.entity_id ILIKE ${term})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await db.query(
    `SELECT count(*)::int AS n FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_id ${whereSql}`,
    params,
  );
  const lim = p(limit);
  const off = p(offset);
  const { rows } = await db.query(
    `SELECT l.*, u.full_name AS actor_name, u.email AS actor_email, u.role AS actor_role
       FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_id
       ${whereSql}
      ORDER BY l.created_at DESC, l.id DESC LIMIT ${lim} OFFSET ${off}`,
    params,
  );
  return { items: rows.map(toLog), total: total.rows[0].n };
}

async function distinctActions(db) {
  const { rows } = await db.query('SELECT DISTINCT action FROM audit_logs ORDER BY action');
  return rows.map((r) => r.action);
}

module.exports = { insert, list, distinctActions };
