'use strict';

/**
 * Converts raw custody event rows (joined with user display info) into
 * human-friendly timeline entries. The public variant strips internal IDs,
 * free-text notes and any private contact data.
 */

const ROLE_LABEL = { FARMER: 'Farmer', DISTRIBUTOR: 'Distributor', RETAILER: 'Retailer', ADMIN: 'Administrator' };
const MOVEMENT_LABEL = {
  PICKED_UP: 'Picked up',
  IN_TRANSIT: 'In transit',
  AT_WAREHOUSE: 'At warehouse',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
};
const AVAILABILITY_LABEL = { IN_STOCK: 'In stock', LOW_STOCK: 'Low stock', OUT_OF_STOCK: 'Out of stock' };

const displayName = (name, org) => org || name || 'Unknown participant';
const UNIT_TEXT = { KG: 'kg', TON: 't', PIECE: 'pcs', DOZEN: 'dozen', CRATE: 'crates', SACK: 'sacks', LITRE: 'L' };
const qtyText = (q, unit) => `${Number(q).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${UNIT_TEXT[unit] || unit}`;

function party(row, prefix, { isPublic }) {
  const name = row[`${prefix}_name`];
  if (!name) return null;
  const out = {
    name: displayName(name, row[`${prefix}_org`]),
    role: row[`${prefix}_role`],
  };
  if (row[`${prefix}_location`] !== undefined) out.location = row[`${prefix}_location`] || null;
  if (!isPublic) {
    out.fullName = name;
    out.organizationName = row[`${prefix}_org`] || null;
  }
  return out;
}

function describe(row) {
  const data = row.event_data || {};
  const actor = displayName(row.actor_name, row.actor_org);
  const recipient = displayName(row.recipient_name, row.recipient_org);
  const snap = data.batch || {};
  switch (row.event_type) {
    case 'BATCH_REGISTERED':
      return {
        title: 'Batch registered at farm',
        description: `${actor} registered ${qtyText(snap.quantity, snap.unit)} of ${snap.productName} harvested on ${snap.harvestDate} at ${snap.originFarm}, ${snap.originLocation}.`,
      };
    case 'BATCH_UPDATED':
      return {
        title: 'Batch details updated',
        description: `${actor} updated: ${Object.keys(data.changes || {}).join(', ') || 'details'}.`,
      };
    case 'TRANSFER_REQUESTED':
      return {
        title: 'Custody transfer requested',
        description: `${actor} requested to transfer custody to ${recipient} (${ROLE_LABEL[row.recipient_role] || 'participant'}).`,
      };
    case 'TRANSFER_ACCEPTED':
      return {
        title: 'Custody transferred',
        description: `${displayName(row.new_name, row.new_org)} accepted custody from ${displayName(row.prev_name, row.prev_org)}.`,
      };
    case 'TRANSFER_REJECTED':
      return { title: 'Transfer rejected', description: `${actor} rejected the custody transfer. Custody did not change.` };
    case 'TRANSFER_CANCELLED':
      return { title: 'Transfer cancelled', description: `${actor} cancelled the pending transfer to ${recipient}.` };
    case 'MOVEMENT_RECORDED':
      return {
        title: `Movement: ${MOVEMENT_LABEL[data.movementType] || data.movementType}`,
        description: `${actor} recorded the batch as "${MOVEMENT_LABEL[data.movementType] || data.movementType}" at ${data.location}.`,
      };
    case 'AVAILABILITY_UPDATED':
      return {
        title: 'Availability updated',
        description: `${actor} set availability to ${AVAILABILITY_LABEL[data.availabilityStatus] || data.availabilityStatus} (${Number(data.availableQuantity).toLocaleString('en-US')} available).`,
      };
    case 'QR_GENERATED':
      return { title: 'Traceability QR code issued', description: `${actor} generated the consumer traceability QR code.` };
    default:
      return { title: row.event_type, description: '' };
  }
}

function publicDetails(row) {
  const data = row.event_data || {};
  switch (row.event_type) {
    case 'BATCH_REGISTERED':
    case 'BATCH_UPDATED': {
      const s = data.batch || {};
      const details = {
        productName: s.productName, category: s.category, variety: s.variety || null, quantity: s.quantity,
        unit: s.unit, harvestDate: s.harvestDate, originFarm: s.originFarm, originLocation: s.originLocation,
      };
      if (row.event_type === 'BATCH_UPDATED') details.changedFields = Object.keys(data.changes || {});
      return details;
    }
    case 'MOVEMENT_RECORDED':
      return { movementType: data.movementType, location: data.location };
    case 'AVAILABILITY_UPDATED':
      return { availabilityStatus: data.availabilityStatus, availableQuantity: data.availableQuantity };
    case 'TRANSFER_ACCEPTED':
      return { batchStatus: data.batchStatus };
    default:
      return {};
  }
}

function toTimelineEntry(row, { isPublic = false } = {}) {
  const { title, description } = describe(row);
  const entry = {
    sequenceNo: Number(row.sequence_no),
    eventType: row.event_type,
    title,
    description,
    timestamp: row.event_timestamp,
    actor: party(row, 'actor', { isPublic }),
    previousCustodian: party(row, 'prev', { isPublic }),
    newCustodian: party(row, 'new', { isPublic }),
    details: isPublic ? publicDetails(row) : row.event_data,
    previousHash: row.previous_hash,
    eventHash: row.event_hash,
  };
  if (!isPublic) {
    entry.id = Number(row.id);
    entry.actorId = row.actor_id;
    entry.transferId = row.transfer_id;
    entry.previousCustodianId = row.previous_custodian_id;
    entry.newCustodianId = row.new_custodian_id;
  }
  return entry;
}

module.exports = { toTimelineEntry, ROLE_LABEL, MOVEMENT_LABEL, AVAILABILITY_LABEL };
