'use strict';

const bcrypt = require('bcrypt');
const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES, TRANSFER_RULES } = require('../utils/constants');
const userRepo = require('../repositories/user.repository');
const transferRepo = require('../repositories/transfer.repository');
const audit = require('./audit.service');
const { hashPassword } = require('./auth.service');

async function getProfile(userId) {
  const user = await userRepo.findById(pool, userId);
  if (!user) throw ApiError.notFound('User not found.');
  return user;
}

async function updateProfile(userId, input, ip) {
  const user = await userRepo.updateProfile(pool, userId, {
    fullName: input.fullName.trim(),
    organizationName: input.organizationName || null,
    phone: input.phone || null,
    location: input.location || null,
  });
  await audit.record(pool, { actorId: userId, action: 'PROFILE_UPDATED', entityType: 'USER', entityId: userId, ipAddress: ip });
  return user;
}

async function changePassword(userId, { currentPassword, newPassword }, ip) {
  const row = await userRepo.findByIdWithPassword(pool, userId);
  if (!row) throw ApiError.notFound('User not found.');
  const ok = await bcrypt.compare(currentPassword, row.password_hash);
  if (!ok) throw ApiError.badRequest('Current password is incorrect.');
  if (currentPassword === newPassword) throw ApiError.badRequest('New password must be different from the current password.');
  await userRepo.updatePassword(pool, userId, await hashPassword(newPassword));
  await audit.record(pool, { actorId: userId, action: 'PASSWORD_CHANGED', entityType: 'USER', entityId: userId, ipAddress: ip });
}

/** Active users the caller is allowed to send batches to (next role in the chain). */
async function listRecipients(user, q) {
  const rule = TRANSFER_RULES[user.role];
  if (!rule) throw ApiError.forbidden('Your role cannot initiate custody transfers.');
  return userRepo.listActiveByRole(pool, rule.recipientRole, q);
}

// ----------------------------- Administration -----------------------------

async function listUsers(filters) {
  return userRepo.list(pool, filters);
}

async function setStatus(admin, targetId, status, ip) {
  if (admin.id === targetId) throw ApiError.badRequest('You cannot change the status of your own account.');
  return withTransaction(async (client) => {
    const target = await userRepo.findByIdForUpdate(client, targetId);
    if (!target) throw ApiError.notFound('User not found.');
    if (target.status === status) return target;
    const updated = await userRepo.updateStatus(client, targetId, status);
    await audit.record(client, {
      actorId: admin.id, action: 'USER_STATUS_CHANGED', entityType: 'USER', entityId: targetId,
      details: { email: target.email, from: target.status, to: status }, ipAddress: ip,
    });
    return updated;
  });
}

/**
 * Change a user's role. To protect custody history consistency, the user must
 * not currently hold any batch, have pending transfers, or have registered batches.
 */
async function setRole(admin, targetId, role, ip) {
  if (admin.id === targetId) throw ApiError.badRequest('You cannot change your own role.');
  return withTransaction(async (client) => {
    const target = await userRepo.findByIdForUpdate(client, targetId);
    if (!target) throw ApiError.notFound('User not found.');
    if (target.role === role) return target;

    const { rows } = await client.query(
      `SELECT
         (SELECT count(*) FROM batches WHERE current_custodian_id = $1 OR farmer_id = $1)::int AS batches,
         (SELECT count(*) FROM custody_transfers WHERE from_user_id = $1 OR to_user_id = $1)::int AS transfers`,
      [targetId],
    );
    if (rows[0].batches > 0 || rows[0].transfers > 0) {
      throw ApiError.conflict(
        'This user already participates in custody records. Changing their role would make historical records inconsistent. Suspend the account and create a new one instead.',
      );
    }
    if (target.role === ROLES.ADMIN) {
      const admins = await client.query("SELECT count(*)::int AS n FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE'");
      if (admins.rows[0].n <= 1) throw ApiError.conflict('The last active administrator cannot be demoted.');
    }
    const updated = await userRepo.updateRole(client, targetId, role);
    await audit.record(client, {
      actorId: admin.id, action: 'USER_ROLE_CHANGED', entityType: 'USER', entityId: targetId,
      details: { email: target.email, from: target.role, to: role }, ipAddress: ip,
    });
    return updated;
  });
}

async function pendingTransferCount(userId) {
  return transferRepo.countPendingInvolving(pool, userId);
}

module.exports = {
  getProfile, updateProfile, changePassword, listRecipients, listUsers, setStatus, setRole, pendingTransferCount,
};
