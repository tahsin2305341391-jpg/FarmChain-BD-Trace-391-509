'use strict';

const QRCode = require('qrcode');
const config = require('../config/env');
const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');
const { formatBatchCode, generatePublicTraceId } = require('../utils/ids');
const { toDecimalString, cleanString } = require('../utils/format');
const batchRepo = require('../repositories/batch.repository');
const productRepo = require('../repositories/product.repository');
const eventRepo = require('../repositories/event.repository');
const movementRepo = require('../repositories/movement.repository');
const chain = require('./chain.service');
const audit = require('./audit.service');
const { toTimelineEntry } = require('./timeline.presenter');

/** Snapshot of the batch fields that are anchored in the hash chain. */
function snapshotOf(row) {
  return {
    batchCode: row.batch_code,
    publicTraceId: row.public_trace_id,
    productId: row.product_id,
    farmerId: row.farmer_id,
    productName: row.product_name,
    category: row.category,
    variety: row.variety || null,
    quantity: toDecimalString(row.quantity),
    unit: row.unit,
    harvestDate: row.harvest_date,
    originFarm: row.origin_farm,
    originLocation: row.origin_location,
    notes: row.notes || null,
  };
}

function traceUrlFor(publicTraceId) {
  return `${config.publicAppUrl}/trace/${publicTraceId}`;
}

function assertNotFutureDate(dateStr) {
  const today = new Date().toISOString().slice(0, 10);
  if (dateStr > today) throw ApiError.unprocessable('Harvest date cannot be in the future.');
}

// --------------------------------------------------------------------------
// Access helpers
// --------------------------------------------------------------------------

async function getAccessibleBatch(user, batchId) {
  const batch = await batchRepo.findById(pool, batchId);
  if (!batch) throw ApiError.notFound('Batch not found.');
  if (user.role === ROLES.ADMIN) return batch;
  const allowed = await batchRepo.isParticipant(pool, batchId, user.id);
  if (!allowed) throw ApiError.notFound('Batch not found.');
  return batch;
}

async function lockBatch(client, batchId) {
  const batch = await batchRepo.findRawForUpdate(client, batchId);
  if (!batch) throw ApiError.notFound('Batch not found.');
  return batch;
}

function assertCustodian(batch, user, message) {
  if (batch.current_custodian_id !== user.id) {
    throw ApiError.forbidden(message || 'Only the current custodian of this batch can perform this action.');
  }
}

// --------------------------------------------------------------------------
// Registration & management
// --------------------------------------------------------------------------

async function create(user, input, ip) {
  assertNotFutureDate(input.harvestDate);
  const product = await productRepo.findById(pool, input.productId);
  if (!product || product.farmerId !== user.id) throw ApiError.unprocessable('Selected product was not found in your catalogue.');
  if (!product.isActive) throw ApiError.unprocessable('Selected product is inactive. Reactivate it before registering batches.');

  const batchId = await withTransaction(async (client) => {
    const seq = await batchRepo.nextBatchCodeValue(client);
    const row = await batchRepo.insert(client, {
      batchCode: formatBatchCode(seq),
      publicTraceId: generatePublicTraceId(),
      productId: product.id,
      farmerId: user.id,
      productName: product.name,
      category: product.category,
      variety: product.variety,
      quantity: toDecimalString(input.quantity),
      unit: input.unit,
      harvestDate: input.harvestDate,
      originFarm: input.originFarm.trim(),
      originLocation: input.originLocation.trim(),
      notes: cleanString(input.notes),
    });
    // Lock the fresh row so the genesis event is written under the same rules as later events.
    const locked = await lockBatch(client, row.id);
    await chain.appendEvent(client, locked, {
      eventType: 'BATCH_REGISTERED',
      actorId: user.id,
      previousCustodianId: null,
      newCustodianId: user.id,
      eventData: { batch: snapshotOf(locked) },
    });
    await audit.record(client, {
      actorId: user.id, action: 'BATCH_REGISTERED', entityType: 'BATCH', entityId: row.id,
      details: { batchCode: row.batch_code, productName: row.product_name }, ipAddress: ip,
    });
    return row.id;
  });
  return batchRepo.findById(pool, batchId);
}

const EDITABLE = [
  ['quantity', 'quantity'], ['unit', 'unit'], ['harvestDate', 'harvest_date'],
  ['originFarm', 'origin_farm'], ['originLocation', 'origin_location'], ['notes', 'notes'],
];

/**
 * Farmers may correct batch details only while the batch is still at the farm
 * and has never been offered to anyone. Each correction is itself recorded in
 * the hash chain (BATCH_UPDATED) with before/after values.
 */
async function update(user, batchId, input, ip) {
  if (input.harvestDate) assertNotFutureDate(input.harvestDate);
  await withTransaction(async (client) => {
    const batch = await lockBatch(client, batchId);
    if (batch.farmer_id !== user.id) throw ApiError.notFound('Batch not found.');
    if (batch.status !== 'AT_FARM' || batch.current_custodian_id !== user.id) {
      throw ApiError.conflict('Batch details can only be edited while the batch is still at the farm.');
    }
    const transfers = await client.query('SELECT count(*)::int AS n FROM custody_transfers WHERE batch_id = $1', [batchId]);
    if (transfers.rows[0].n > 0) {
      throw ApiError.conflict('Batch details are locked once a custody transfer has been requested.');
    }

    const next = {
      quantity: input.quantity !== undefined ? toDecimalString(input.quantity) : toDecimalString(batch.quantity),
      unit: input.unit ?? batch.unit,
      harvestDate: input.harvestDate ?? batch.harvest_date,
      originFarm: input.originFarm !== undefined ? input.originFarm.trim() : batch.origin_farm,
      originLocation: input.originLocation !== undefined ? input.originLocation.trim() : batch.origin_location,
      notes: input.notes !== undefined ? cleanString(input.notes) : batch.notes,
    };
    const changes = {};
    for (const [key, column] of EDITABLE) {
      const before = key === 'quantity' ? toDecimalString(batch[column]) : (batch[column] ?? null);
      const after = next[key] ?? null;
      if (before !== after) changes[key] = { from: before, to: after };
    }
    if (!Object.keys(changes).length) return;

    await batchRepo.updateDetails(client, batchId, next);
    const fresh = await batchRepo.findRawForUpdate(client, batchId);
    await chain.appendEvent(client, fresh, {
      eventType: 'BATCH_UPDATED',
      actorId: user.id,
      previousCustodianId: user.id,
      eventData: { batch: snapshotOf(fresh), changes },
    });
    await audit.record(client, {
      actorId: user.id, action: 'BATCH_UPDATED', entityType: 'BATCH', entityId: batchId,
      details: { batchCode: batch.batch_code, changedFields: Object.keys(changes) }, ipAddress: ip,
    });
  });
  return batchRepo.findById(pool, batchId);
}

async function list(user, filters) {
  return batchRepo.list(pool, {
    ...filters,
    userId: user.id,
    role: user.role,
    isAdmin: user.role === ROLES.ADMIN,
  });
}

async function getTimeline(user, batchId) {
  await getAccessibleBatch(user, batchId);
  const rows = await eventRepo.findTimelineByBatch(pool, batchId);
  return rows.map((row) => toTimelineEntry(row, { isPublic: false }));
}

// --------------------------------------------------------------------------
// Distributor: movement & location records
// --------------------------------------------------------------------------

async function recordMovement(user, batchId, input, ip) {
  return withTransaction(async (client) => {
    const batch = await lockBatch(client, batchId);
    assertCustodian(batch, user, 'Only the distributor currently holding this batch can record movement.');
    if (batch.status !== 'WITH_DISTRIBUTOR') throw ApiError.conflict('Movement can only be recorded while the batch is with a distributor.');

    const location = input.location.trim();
    const note = cleanString(input.note);
    const event = await chain.appendEvent(client, batch, {
      eventType: 'MOVEMENT_RECORDED',
      actorId: user.id,
      previousCustodianId: user.id,
      eventData: { movementType: input.movementType, location, note },
    });
    const movement = await movementRepo.insert(client, {
      batchId, custodyEventId: event.id, recordedBy: user.id, movementType: input.movementType,
      location, note, recordedAt: event.event_timestamp,
    });
    await audit.record(client, {
      actorId: user.id, action: 'MOVEMENT_RECORDED', entityType: 'BATCH', entityId: batchId,
      details: { batchCode: batch.batch_code, movementType: input.movementType, location }, ipAddress: ip,
    });
    return movement;
  });
}

async function listMovements(user, batchId) {
  await getAccessibleBatch(user, batchId);
  return movementRepo.listByBatch(pool, batchId);
}

// --------------------------------------------------------------------------
// Retailer: availability & QR codes
// --------------------------------------------------------------------------

async function updateAvailability(user, batchId, input, ip) {
  await withTransaction(async (client) => {
    const batch = await lockBatch(client, batchId);
    assertCustodian(batch, user, 'Only the retailer currently holding this batch can manage its availability.');
    if (batch.status !== 'WITH_RETAILER') throw ApiError.conflict('Availability can only be managed once the batch is with a retailer.');

    const status = input.availabilityStatus;
    let qty = input.availableQuantity !== undefined && input.availableQuantity !== null
      ? Number(input.availableQuantity)
      : Number(batch.available_quantity ?? batch.quantity);
    if (status === 'OUT_OF_STOCK') qty = 0;
    if (qty < 0) throw ApiError.unprocessable('Available quantity cannot be negative.');
    if (qty > Number(batch.quantity)) throw ApiError.unprocessable(`Available quantity cannot exceed the batch quantity (${batch.quantity}).`);
    if (status !== 'OUT_OF_STOCK' && qty === 0) throw ApiError.unprocessable('Use "Out of stock" when the available quantity is zero.');

    const availableQuantity = toDecimalString(qty);
    if (batch.availability_status === status && toDecimalString(batch.available_quantity) === availableQuantity) return;

    await batchRepo.updateAvailability(client, batchId, { availabilityStatus: status, availableQuantity });
    await chain.appendEvent(client, batch, {
      eventType: 'AVAILABILITY_UPDATED',
      actorId: user.id,
      previousCustodianId: user.id,
      eventData: {
        availabilityStatus: status,
        availableQuantity,
        previousStatus: batch.availability_status,
        previousQuantity: toDecimalString(batch.available_quantity),
        note: cleanString(input.note),
      },
    });
    await audit.record(client, {
      actorId: user.id, action: 'AVAILABILITY_UPDATED', entityType: 'BATCH', entityId: batchId,
      details: { batchCode: batch.batch_code, availabilityStatus: status, availableQuantity }, ipAddress: ip,
    });
  });
  return batchRepo.findById(pool, batchId);
}

async function renderQr(batch) {
  const traceUrl = traceUrlFor(batch.publicTraceId);
  const options = { errorCorrectionLevel: 'M', margin: 2, color: { dark: '#14532d', light: '#ffffff' } };
  const [dataUrl, svg] = await Promise.all([
    QRCode.toDataURL(traceUrl, { ...options, width: 512 }),
    QRCode.toString(traceUrl, { ...options, type: 'svg' }),
  ]);
  return {
    batchId: batch.id,
    batchCode: batch.batchCode,
    productName: batch.productName,
    publicTraceId: batch.publicTraceId,
    traceUrl,
    dataUrl,
    svg,
    generatedAt: batch.qrGeneratedAt,
  };
}

/** Generate (first call) or re-issue (later calls) the consumer QR code. */
async function generateQr(user, batchId, ip) {
  await withTransaction(async (client) => {
    const batch = await lockBatch(client, batchId);
    assertCustodian(batch, user, 'Only the retailer currently holding this batch can generate its QR code.');
    if (batch.status !== 'WITH_RETAILER') throw ApiError.conflict('QR codes can only be generated once the batch is with a retailer.');
    if (batch.qr_generated_at) return; // idempotent: same QR, no duplicate chain event

    await batchRepo.markQrGenerated(client, batchId);
    await chain.appendEvent(client, batch, {
      eventType: 'QR_GENERATED',
      actorId: user.id,
      previousCustodianId: user.id,
      eventData: { publicTraceId: batch.public_trace_id, traceUrl: traceUrlFor(batch.public_trace_id) },
    });
    await audit.record(client, {
      actorId: user.id, action: 'QR_GENERATED', entityType: 'BATCH', entityId: batchId,
      details: { batchCode: batch.batch_code }, ipAddress: ip,
    });
  });
  return renderQr(await batchRepo.findById(pool, batchId));
}

async function getQr(user, batchId) {
  const batch = await getAccessibleBatch(user, batchId);
  if (!batch.qrGeneratedAt) throw ApiError.notFound('A QR code has not been generated for this batch yet.');
  return renderQr(batch);
}

module.exports = {
  snapshotOf,
  traceUrlFor,
  getAccessibleBatch,
  create,
  update,
  list,
  getTimeline,
  recordMovement,
  listMovements,
  updateAvailability,
  generateQr,
  getQr,
};
