'use strict';

const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES, TRANSFER_RULES } = require('../utils/constants');
const { toDecimalString, cleanString } = require('../utils/format');
const batchRepo = require('../repositories/batch.repository');
const transferRepo = require('../repositories/transfer.repository');
const userRepo = require('../repositories/user.repository');
const chain = require('./chain.service');
const audit = require('./audit.service');

const NEXT_STATUS = { AT_FARM: 'WITH_DISTRIBUTOR', WITH_DISTRIBUTOR: 'WITH_RETAILER' };
const RECIPIENT_ROLE_FOR_STATUS = { AT_FARM: ROLES.DISTRIBUTOR, WITH_DISTRIBUTOR: ROLES.RETAILER };

async function lockBatch(client, batchId) {
  const batch = await batchRepo.findRawForUpdate(client, batchId);
  if (!batch) throw ApiError.notFound('Batch not found.');
  return batch;
}

/**
 * Load a transfer and lock both its batch and the transfer row.
 * Lock order is always batch -> transfer, matching create(), to avoid deadlocks.
 */
async function lockTransferWithBatch(client, transferId) {
  const { rows } = await client.query('SELECT batch_id FROM custody_transfers WHERE id = $1', [transferId]);
  if (!rows.length) throw ApiError.notFound('Transfer not found.');
  const batch = await lockBatch(client, rows[0].batch_id);
  const transfer = await transferRepo.findRawForUpdate(client, transferId);
  return { batch, transfer };
}

/** FR-006: the current custodian requests a custody transfer to the next participant. */
async function create(user, { batchId, toUserId, note }, ip) {
  const rule = TRANSFER_RULES[user.role];
  if (!rule) throw ApiError.forbidden('Your role cannot initiate custody transfers.');

  const transferId = await withTransaction(async (client) => {
    const batch = await lockBatch(client, batchId);
    if (batch.current_custodian_id !== user.id) {
      throw ApiError.forbidden('Only the current custodian of this batch can initiate a transfer.');
    }
    if (batch.status !== rule.requiredStatus) {
      throw ApiError.conflict('This batch cannot be transferred from its current stage.');
    }
    const pending = await transferRepo.findPendingForBatch(client, batchId);
    if (pending) throw ApiError.conflict('This batch already has a pending transfer request. Cancel it or wait for a response.');

    if (toUserId === user.id) throw ApiError.badRequest('You cannot transfer a batch to yourself.');
    const recipient = await userRepo.findById(client, toUserId);
    if (!recipient || recipient.role !== rule.recipientRole) {
      throw ApiError.unprocessable(`The recipient must be a registered ${rule.recipientRole.toLowerCase()}.`);
    }
    if (recipient.status !== 'ACTIVE') throw ApiError.unprocessable('The selected recipient account is not active.');

    const cleanNote = cleanString(note);
    const transfer = await transferRepo.insert(client, { batchId, fromUserId: user.id, toUserId, note: cleanNote });
    await chain.appendEvent(client, batch, {
      eventType: 'TRANSFER_REQUESTED',
      actorId: user.id,
      previousCustodianId: user.id,
      transferId: transfer.id,
      eventData: { recipientId: recipient.id, recipientRole: recipient.role, note: cleanNote },
    });
    await audit.record(client, {
      actorId: user.id, action: 'TRANSFER_REQUESTED', entityType: 'TRANSFER', entityId: transfer.id,
      details: { batchCode: batch.batch_code, toUserId: recipient.id, toRole: recipient.role }, ipAddress: ip,
    });
    return transfer.id;
  });
  return transferRepo.findById(pool, transferId);
}

/** FR-007/FR-008: the intended recipient accepts; custody changes atomically. */
async function accept(user, transferId, { note } = {}, ip) {
  await withTransaction(async (client) => {
    const { batch, transfer } = await lockTransferWithBatch(client, transferId);
    if (transfer.to_user_id !== user.id) throw ApiError.forbidden('Only the intended recipient can accept this transfer.');
    if (transfer.status !== 'PENDING') throw ApiError.conflict(`This transfer has already been ${transfer.status.toLowerCase()}.`);
    if (batch.current_custodian_id !== transfer.from_user_id) {
      throw ApiError.conflict('Custody of this batch has changed since the request was made.');
    }
    const nextStatus = NEXT_STATUS[batch.status];
    if (!nextStatus || RECIPIENT_ROLE_FOR_STATUS[batch.status] !== user.role) {
      throw ApiError.conflict('This transfer is not valid for the batch\'s current stage.');
    }

    const toRetailer = nextStatus === 'WITH_RETAILER';
    const availabilityStatus = toRetailer ? 'IN_STOCK' : null;
    const availableQuantity = toRetailer ? toDecimalString(batch.quantity) : null;
    const responseNote = cleanString(note);

    const updated = await transferRepo.respond(client, transferId, { status: 'ACCEPTED', responseNote });
    if (!updated) throw ApiError.conflict('This transfer is no longer pending.');
    await batchRepo.updateCustody(client, batch.id, {
      custodianId: user.id, status: nextStatus, availabilityStatus, availableQuantity,
    });
    const eventData = { batchStatus: nextStatus, note: responseNote };
    if (toRetailer) Object.assign(eventData, { availabilityStatus, availableQuantity });
    await chain.appendEvent(client, batch, {
      eventType: 'TRANSFER_ACCEPTED',
      actorId: user.id,
      previousCustodianId: transfer.from_user_id,
      newCustodianId: user.id,
      transferId,
      eventData,
    });
    await audit.record(client, {
      actorId: user.id, action: 'TRANSFER_ACCEPTED', entityType: 'TRANSFER', entityId: transferId,
      details: { batchCode: batch.batch_code, fromUserId: transfer.from_user_id, newStatus: nextStatus }, ipAddress: ip,
    });
  });
  return transferRepo.findById(pool, transferId);
}

/** FR-007: the intended recipient rejects; custody does NOT change. */
async function reject(user, transferId, { reason } = {}, ip) {
  await withTransaction(async (client) => {
    const { batch, transfer } = await lockTransferWithBatch(client, transferId);
    if (transfer.to_user_id !== user.id) throw ApiError.forbidden('Only the intended recipient can reject this transfer.');
    if (transfer.status !== 'PENDING') throw ApiError.conflict(`This transfer has already been ${transfer.status.toLowerCase()}.`);

    const responseNote = cleanString(reason);
    const updated = await transferRepo.respond(client, transferId, { status: 'REJECTED', responseNote });
    if (!updated) throw ApiError.conflict('This transfer is no longer pending.');
    await chain.appendEvent(client, batch, {
      eventType: 'TRANSFER_REJECTED',
      actorId: user.id,
      previousCustodianId: batch.current_custodian_id,
      transferId,
      eventData: { recipientId: user.id, reason: responseNote },
    });
    await audit.record(client, {
      actorId: user.id, action: 'TRANSFER_REJECTED', entityType: 'TRANSFER', entityId: transferId,
      details: { batchCode: batch.batch_code, reason: responseNote }, ipAddress: ip,
    });
  });
  return transferRepo.findById(pool, transferId);
}

/** The sender withdraws a pending request; custody does NOT change. */
async function cancel(user, transferId, { reason } = {}, ip) {
  await withTransaction(async (client) => {
    const { batch, transfer } = await lockTransferWithBatch(client, transferId);
    if (transfer.from_user_id !== user.id) throw ApiError.forbidden('Only the sender can cancel this transfer.');
    if (transfer.status !== 'PENDING') throw ApiError.conflict(`This transfer has already been ${transfer.status.toLowerCase()}.`);

    const responseNote = cleanString(reason);
    const updated = await transferRepo.respond(client, transferId, { status: 'CANCELLED', responseNote });
    if (!updated) throw ApiError.conflict('This transfer is no longer pending.');
    await chain.appendEvent(client, batch, {
      eventType: 'TRANSFER_CANCELLED',
      actorId: user.id,
      previousCustodianId: batch.current_custodian_id,
      transferId,
      eventData: { recipientId: transfer.to_user_id, reason: responseNote },
    });
    await audit.record(client, {
      actorId: user.id, action: 'TRANSFER_CANCELLED', entityType: 'TRANSFER', entityId: transferId,
      details: { batchCode: batch.batch_code }, ipAddress: ip,
    });
  });
  return transferRepo.findById(pool, transferId);
}

async function list(user, filters) {
  return transferRepo.list(pool, { ...filters, userId: user.id, isAdmin: user.role === ROLES.ADMIN });
}

async function getById(user, transferId) {
  const transfer = await transferRepo.findById(pool, transferId);
  if (!transfer) throw ApiError.notFound('Transfer not found.');
  if (user.role !== ROLES.ADMIN && transfer.from.id !== user.id && transfer.to.id !== user.id) {
    throw ApiError.notFound('Transfer not found.');
  }
  return transfer;
}

module.exports = { create, accept, reject, cancel, list, getById };
