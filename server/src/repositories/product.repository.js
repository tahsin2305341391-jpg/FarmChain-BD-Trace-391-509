'use strict';

function toProduct(row) {
  if (!row) return null;
  const product = {
    id: row.id,
    farmerId: row.farmer_id,
    name: row.name,
    category: row.category,
    variety: row.variety,
    description: row.description,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (row.batch_count !== undefined) product.batchCount = Number(row.batch_count);
  if (row.farmer_name !== undefined) {
    product.farmer = { id: row.farmer_id, fullName: row.farmer_name, organizationName: row.farmer_org };
  }
  return product;
}

const SELECT = `SELECT p.*, u.full_name AS farmer_name, u.organization_name AS farmer_org,
  (SELECT count(*) FROM batches b WHERE b.product_id = p.id) AS batch_count
  FROM products p JOIN users u ON u.id = p.farmer_id`;

async function create(db, p) {
  const { rows } = await db.query(
    `INSERT INTO products (farmer_id, name, category, variety, description)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [p.farmerId, p.name, p.category, p.variety, p.description],
  );
  return findById(db, rows[0].id);
}

async function findById(db, id) {
  const { rows } = await db.query(`${SELECT} WHERE p.id = $1`, [id]);
  return toProduct(rows[0]);
}

async function update(db, id, p) {
  await db.query(
    'UPDATE products SET name = $2, category = $3, variety = $4, description = $5 WHERE id = $1',
    [id, p.name, p.category, p.variety, p.description],
  );
  return findById(db, id);
}

async function setActive(db, id, isActive) {
  await db.query('UPDATE products SET is_active = $2 WHERE id = $1', [id, isActive]);
  return findById(db, id);
}

async function list(db, { farmerId, q, isActive, limit, offset }) {
  const where = [];
  const params = [];
  if (farmerId) { params.push(farmerId); where.push(`p.farmer_id = $${params.length}`); }
  if (typeof isActive === 'boolean') { params.push(isActive); where.push(`p.is_active = $${params.length}`); }
  if (q) {
    params.push(`%${q}%`);
    const i = params.length;
    where.push(`(p.name ILIKE $${i} OR p.category ILIKE $${i} OR p.variety ILIKE $${i}
      OR u.organization_name ILIKE $${i} OR u.full_name ILIKE $${i})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await db.query(
    `SELECT count(*)::int AS n FROM products p JOIN users u ON u.id = p.farmer_id ${whereSql}`,
    params,
  );
  params.push(limit, offset);
  const { rows } = await db.query(
    `${SELECT} ${whereSql} ORDER BY p.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { items: rows.map(toProduct), total: total.rows[0].n };
}

module.exports = { toProduct, create, findById, update, setActive, list };
