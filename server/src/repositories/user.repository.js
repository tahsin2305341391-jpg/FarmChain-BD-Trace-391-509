'use strict';

const PUBLIC_COLUMNS = `id, full_name, email, role, organization_name, phone, location, status,
  last_login_at, created_at, updated_at`;

function toUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    organizationName: row.organization_name,
    phone: row.phone,
    location: row.location,
    status: row.status,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function findByEmailWithPassword(db, email) {
  const { rows } = await db.query(`SELECT ${PUBLIC_COLUMNS}, password_hash FROM users WHERE email = $1`, [email]);
  return rows[0] || null;
}

async function findByIdWithPassword(db, id) {
  const { rows } = await db.query(`SELECT ${PUBLIC_COLUMNS}, password_hash FROM users WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function findById(db, id) {
  const { rows } = await db.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
  return toUser(rows[0]);
}

async function findByIdForUpdate(db, id) {
  const { rows } = await db.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1 FOR UPDATE`, [id]);
  return toUser(rows[0]);
}

async function create(db, u) {
  const { rows } = await db.query(
    `INSERT INTO users (full_name, email, password_hash, role, organization_name, phone, location, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${PUBLIC_COLUMNS}`,
    [u.fullName, u.email, u.passwordHash, u.role, u.organizationName, u.phone, u.location, u.status],
  );
  return toUser(rows[0]);
}

async function updateProfile(db, id, p) {
  const { rows } = await db.query(
    `UPDATE users SET full_name = $2, organization_name = $3, phone = $4, location = $5
      WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [id, p.fullName, p.organizationName, p.phone, p.location],
  );
  return toUser(rows[0]);
}

async function updatePassword(db, id, passwordHash) {
  await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [id, passwordHash]);
}

async function touchLastLogin(db, id) {
  await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
}

async function updateStatus(db, id, status) {
  const { rows } = await db.query(`UPDATE users SET status = $2 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`, [id, status]);
  return toUser(rows[0]);
}

async function updateRole(db, id, role) {
  const { rows } = await db.query(`UPDATE users SET role = $2 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`, [id, role]);
  return toUser(rows[0]);
}

async function list(db, { role, status, q, limit, offset }) {
  const where = [];
  const params = [];
  if (role) { params.push(role); where.push(`role = $${params.length}`); }
  if (status) { params.push(status); where.push(`status = $${params.length}`); }
  if (q) {
    params.push(`%${q}%`);
    const i = params.length;
    where.push(`(full_name ILIKE $${i} OR email ILIKE $${i} OR organization_name ILIKE $${i})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await db.query(`SELECT count(*)::int AS n FROM users ${whereSql}`, params);
  params.push(limit, offset);
  const { rows } = await db.query(
    `SELECT ${PUBLIC_COLUMNS} FROM users ${whereSql}
      ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { items: rows.map(toUser), total: total.rows[0].n };
}

/** Active users of a given role, with only the fields needed to pick a transfer recipient. */
async function listActiveByRole(db, role, q) {
  const params = [role];
  let filter = '';
  if (q) {
    params.push(`%${q}%`);
    filter = 'AND (full_name ILIKE $2 OR organization_name ILIKE $2 OR location ILIKE $2)';
  }
  const { rows } = await db.query(
    `SELECT id, full_name, organization_name, location, role FROM users
      WHERE role = $1 AND status = 'ACTIVE' ${filter}
      ORDER BY coalesce(organization_name, full_name) LIMIT 100`,
    params,
  );
  return rows.map((r) => ({
    id: r.id, fullName: r.full_name, organizationName: r.organization_name, location: r.location, role: r.role,
  }));
}

async function countByRoleAndStatus(db) {
  const { rows } = await db.query('SELECT role, status, count(*)::int AS n FROM users GROUP BY role, status');
  return rows;
}

module.exports = {
  toUser,
  findByEmailWithPassword,
  findByIdWithPassword,
  findById,
  findByIdForUpdate,
  create,
  updateProfile,
  updatePassword,
  touchLastLogin,
  updateStatus,
  updateRole,
  list,
  listActiveByRole,
  countByRoleAndStatus,
};
