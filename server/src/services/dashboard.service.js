'use strict';

const { pool } = require('../config/db');
const { ROLES } = require('../utils/constants');
const batchRepo = require('../repositories/batch.repository');
const transferRepo = require('../repositories/transfer.repository');
const auditRepo = require('../repositories/audit.repository');
const integrityRepo = require('../repositories/integrity.repository');

async function one(sql, params) {
  const { rows } = await pool.query(sql, params);
  return rows[0];
}

async function farmerStats(user) {
  const counts = await one(
    `SELECT
       (SELECT count(*) FROM products WHERE farmer_id = $1 AND is_active)::int AS active_products,
       (SELECT count(*) FROM batches WHERE farmer_id = $1)::int AS total_batches,
       (SELECT count(*) FROM batches WHERE farmer_id = $1 AND status = 'AT_FARM')::int AS at_farm,
       (SELECT count(*) FROM batches WHERE farmer_id = $1 AND status <> 'AT_FARM')::int AS dispatched,
       (SELECT count(*) FROM custody_transfers WHERE from_user_id = $1 AND status = 'PENDING')::int AS pending_outgoing,
       (SELECT count(*) FROM custody_transfers WHERE from_user_id = $1 AND status = 'REJECTED')::int AS rejected_transfers,
       (SELECT coalesce(sum(quantity), 0) FROM batches WHERE farmer_id = $1 AND unit = 'KG')::numeric AS total_kg`,
    [user.id],
  );
  return counts;
}

async function distributorStats(user) {
  return one(
    `SELECT
       (SELECT count(*) FROM custody_transfers WHERE to_user_id = $1 AND status = 'PENDING')::int AS pending_incoming,
       (SELECT count(*) FROM batches WHERE current_custodian_id = $1)::int AS in_custody,
       (SELECT count(*) FROM custody_transfers WHERE from_user_id = $1 AND status = 'PENDING')::int AS pending_outgoing,
       (SELECT count(*) FROM custody_transfers WHERE from_user_id = $1 AND status = 'ACCEPTED')::int AS forwarded,
       (SELECT count(*) FROM product_movements WHERE recorded_by = $1)::int AS movements_recorded,
       (SELECT count(*) FROM custody_transfers WHERE to_user_id = $1 AND status = 'ACCEPTED')::int AS received`,
    [user.id],
  );
}

async function retailerStats(user) {
  return one(
    `SELECT
       (SELECT count(*) FROM custody_transfers WHERE to_user_id = $1 AND status = 'PENDING')::int AS pending_incoming,
       (SELECT count(*) FROM batches WHERE current_custodian_id = $1)::int AS in_inventory,
       (SELECT count(*) FROM batches WHERE current_custodian_id = $1 AND availability_status = 'IN_STOCK')::int AS in_stock,
       (SELECT count(*) FROM batches WHERE current_custodian_id = $1 AND availability_status = 'LOW_STOCK')::int AS low_stock,
       (SELECT count(*) FROM batches WHERE current_custodian_id = $1 AND availability_status = 'OUT_OF_STOCK')::int AS out_of_stock,
       (SELECT count(*) FROM batches WHERE current_custodian_id = $1 AND qr_generated_at IS NOT NULL)::int AS qr_generated`,
    [user.id],
  );
}

async function adminStats() {
  const counts = await one(`
    SELECT
      (SELECT count(*) FROM users)::int AS total_users,
      (SELECT count(*) FROM users WHERE status = 'PENDING')::int AS pending_users,
      (SELECT count(*) FROM users WHERE status = 'SUSPENDED')::int AS suspended_users,
      (SELECT count(*) FROM products)::int AS total_products,
      (SELECT count(*) FROM batches)::int AS total_batches,
      (SELECT count(*) FROM custody_transfers WHERE status = 'PENDING')::int AS pending_transfers,
      (SELECT count(*) FROM custody_transfers)::int AS total_transfers,
      (SELECT count(*) FROM custody_events)::int AS total_events,
      (SELECT count(*) FROM audit_logs WHERE created_at > now() - interval '24 hours')::int AS activity_24h`);
  const byRole = await pool.query("SELECT role, count(*)::int AS n FROM users GROUP BY role");
  const byStatus = await pool.query('SELECT status, count(*)::int AS n FROM batches GROUP BY status');
  const byTransfer = await pool.query('SELECT status, count(*)::int AS n FROM custody_transfers GROUP BY status');
  const toMap = (rows, key) => Object.fromEntries(rows.map((r) => [r[key], r.n]));
  return {
    ...counts,
    usersByRole: toMap(byRole.rows, 'role'),
    batchesByStatus: toMap(byStatus.rows, 'status'),
    transfersByStatus: toMap(byTransfer.rows, 'status'),
    integrity: await integrityRepo.latestSummary(pool),
  };
}

async function getDashboard(user) {
  const recentLimit = { limit: 5, offset: 0 };
  switch (user.role) {
    case ROLES.FARMER: {
      const [stats, batches, transfers] = await Promise.all([
        farmerStats(user),
        batchRepo.list(pool, { userId: user.id, role: user.role, scope: 'all', ...recentLimit }),
        transferRepo.list(pool, { userId: user.id, direction: 'outgoing', ...recentLimit }),
      ]);
      return { role: user.role, stats, recentBatches: batches.items, recentTransfers: transfers.items };
    }
    case ROLES.DISTRIBUTOR: {
      const [stats, incoming, inventory] = await Promise.all([
        distributorStats(user),
        transferRepo.list(pool, { userId: user.id, direction: 'incoming', status: 'PENDING', ...recentLimit }),
        batchRepo.list(pool, { userId: user.id, role: user.role, scope: 'current', ...recentLimit }),
      ]);
      return { role: user.role, stats, pendingIncoming: incoming.items, recentBatches: inventory.items };
    }
    case ROLES.RETAILER: {
      const [stats, incoming, inventory] = await Promise.all([
        retailerStats(user),
        transferRepo.list(pool, { userId: user.id, direction: 'incoming', status: 'PENDING', ...recentLimit }),
        batchRepo.list(pool, { userId: user.id, role: user.role, scope: 'current', ...recentLimit }),
      ]);
      return { role: user.role, stats, pendingIncoming: incoming.items, recentBatches: inventory.items };
    }
    case ROLES.ADMIN: {
      const [stats, activity] = await Promise.all([
        adminStats(),
        auditRepo.list(pool, { limit: 8, offset: 0 }),
      ]);
      return { role: user.role, stats, recentActivity: activity.items };
    }
    default:
      return { role: user.role, stats: {} };
  }
}

module.exports = { getDashboard };
