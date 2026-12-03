'use strict';

const ROLES = Object.freeze({
  FARMER: 'FARMER',
  DISTRIBUTOR: 'DISTRIBUTOR',
  RETAILER: 'RETAILER',
  ADMIN: 'ADMIN',
});

/** Roles a member of the public may self-register as. Admins are created by script only. */
const SELF_REGISTER_ROLES = [ROLES.FARMER, ROLES.DISTRIBUTOR, ROLES.RETAILER];

const ACCOUNT_STATUS = ['PENDING', 'ACTIVE', 'SUSPENDED'];
const UNITS = ['KG', 'TON', 'PIECE', 'DOZEN', 'CRATE', 'SACK', 'LITRE'];
const BATCH_STATUS = ['AT_FARM', 'WITH_DISTRIBUTOR', 'WITH_RETAILER'];
const AVAILABILITY = ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'];
const TRANSFER_STATUS = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'];
const MOVEMENT_TYPES = ['PICKED_UP', 'IN_TRANSIT', 'AT_WAREHOUSE', 'OUT_FOR_DELIVERY', 'DELIVERED'];

/**
 * Supply-chain transition rules: who may send a batch to whom, and which batch
 * status the sender must be in. Farmer -> Distributor -> Retailer only.
 */
const TRANSFER_RULES = Object.freeze({
  FARMER: { recipientRole: ROLES.DISTRIBUTOR, requiredStatus: 'AT_FARM', resultingStatus: 'WITH_DISTRIBUTOR' },
  DISTRIBUTOR: { recipientRole: ROLES.RETAILER, requiredStatus: 'WITH_DISTRIBUTOR', resultingStatus: 'WITH_RETAILER' },
});

module.exports = {
  ROLES,
  SELF_REGISTER_ROLES,
  ACCOUNT_STATUS,
  UNITS,
  BATCH_STATUS,
  AVAILABILITY,
  TRANSFER_STATUS,
  MOVEMENT_TYPES,
  TRANSFER_RULES,
};
