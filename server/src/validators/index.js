'use strict';

/**
 * Request validation rules (express-validator). Every write endpoint uses
 * these, and only validated fields reach the services (see middleware/validate).
 */
const { body, param, query } = require('express-validator');
const {
  SELF_REGISTER_ROLES, ACCOUNT_STATUS, UNITS, BATCH_STATUS, AVAILABILITY, TRANSFER_STATUS, MOVEMENT_TYPES, ROLES,
} = require('../utils/constants');

const PASSWORD_RULE_MSG = 'Password must be 8-72 characters and contain at least one letter and one number.';
const password = (field) => body(field)
  .isString().withMessage(PASSWORD_RULE_MSG)
  .isLength({ min: 8, max: 72 }).withMessage(PASSWORD_RULE_MSG)
  .matches(/[A-Za-z]/).withMessage(PASSWORD_RULE_MSG)
  .matches(/\d/).withMessage(PASSWORD_RULE_MSG);

const optionalText = (field, max, label) => body(field)
  .optional({ values: 'null' })
  .isString().withMessage(`${label} must be text.`)
  .trim()
  .isLength({ max }).withMessage(`${label} must be at most ${max} characters.`);

const requiredText = (field, min, max, label) => body(field)
  .exists({ values: 'falsy' }).withMessage(`${label} is required.`)
  .bail()
  .isString().withMessage(`${label} must be text.`)
  .trim()
  .isLength({ min, max }).withMessage(`${label} must be between ${min} and ${max} characters.`);

const phone = body('phone')
  .optional({ values: 'falsy' })
  .trim()
  .matches(/^\+?[0-9\s-]{7,20}$/).withMessage('Enter a valid phone number.');

const uuidParam = (name = 'id') => param(name).isUUID().withMessage('Invalid identifier.');
const pageQuery = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('q').optional().isString().trim().isLength({ max: 100 }),
];

const quantity = (field, required) => {
  const chain = body(field);
  return (required ? chain.exists({ values: 'null' }).withMessage('Quantity is required.').bail() : chain.optional())
    .isFloat({ gt: 0, max: 9999999999 }).withMessage('Quantity must be a positive number.')
    .custom((v) => /^\d+(\.\d{1,2})?$/.test(String(v))).withMessage('Quantity may have at most 2 decimal places.');
};

const harvestDate = (required) => {
  const chain = body('harvestDate');
  return (required ? chain.exists({ values: 'falsy' }).withMessage('Harvest date is required.').bail() : chain.optional())
    .isISO8601({ strict: true }).withMessage('Harvest date must be a valid date (YYYY-MM-DD).')
    .bail()
    .customSanitizer((v) => String(v).slice(0, 10));
};

module.exports = {
  uuidParam,
  pageQuery,

  register: [
    requiredText('fullName', 2, 100, 'Full name'),
    body('email').exists({ values: 'falsy' }).withMessage('Email is required.').bail()
      .isString().trim().toLowerCase()
      .isEmail().withMessage('Enter a valid email address.')
      .isLength({ max: 255 }).withMessage('Email is too long.'),
    password('password'),
    body('role').isIn(SELF_REGISTER_ROLES).withMessage('Choose Farmer, Distributor or Retailer.'),
    optionalText('organizationName', 150, 'Organization name'),
    phone,
    optionalText('location', 200, 'Location'),
  ],

  login: [
    body('email').exists({ values: 'falsy' }).withMessage('Email is required.').bail().isString().trim(),
    body('password').exists({ values: 'falsy' }).withMessage('Password is required.').bail().isString(),
  ],

  updateProfile: [
    requiredText('fullName', 2, 100, 'Full name'),
    optionalText('organizationName', 150, 'Organization name'),
    phone,
    optionalText('location', 200, 'Location'),
  ],

  changePassword: [
    body('currentPassword').exists({ values: 'falsy' }).withMessage('Current password is required.').bail().isString(),
    password('newPassword'),
  ],

  product: [
    requiredText('name', 2, 120, 'Product name'),
    requiredText('category', 2, 60, 'Category'),
    optionalText('variety', 80, 'Variety'),
    optionalText('description', 1000, 'Description'),
  ],

  productStatus: [body('isActive').isBoolean().withMessage('isActive must be true or false.').toBoolean()],

  productList: [...pageQuery, query('active').optional().isIn(['true', 'false']), query('farmerId').optional().isUUID()],

  createBatch: [
    body('productId').isUUID().withMessage('Select a product.'),
    quantity('quantity', true),
    body('unit').isIn(UNITS).withMessage(`Unit must be one of: ${UNITS.join(', ')}.`),
    harvestDate(true),
    requiredText('originFarm', 2, 150, 'Farm name'),
    requiredText('originLocation', 2, 200, 'Origin location'),
    optionalText('notes', 1000, 'Notes'),
  ],

  updateBatch: [
    quantity('quantity', false),
    body('unit').optional().isIn(UNITS).withMessage(`Unit must be one of: ${UNITS.join(', ')}.`),
    harvestDate(false),
    body('originFarm').optional().isString().trim().isLength({ min: 2, max: 150 }).withMessage('Farm name must be 2-150 characters.'),
    body('originLocation').optional().isString().trim().isLength({ min: 2, max: 200 }).withMessage('Origin location must be 2-200 characters.'),
    optionalText('notes', 1000, 'Notes'),
  ],

  batchList: [
    ...pageQuery,
    query('scope').optional().isIn(['all', 'current', 'history']),
    query('status').optional().isIn(BATCH_STATUS),
    query('availability').optional().isIn(AVAILABILITY),
  ],

  movement: [
    body('movementType').isIn(MOVEMENT_TYPES).withMessage('Select a valid movement type.'),
    requiredText('location', 2, 200, 'Location'),
    optionalText('note', 500, 'Note'),
  ],

  availability: [
    body('availabilityStatus').isIn(AVAILABILITY).withMessage('Select a valid availability status.'),
    body('availableQuantity').optional({ values: 'null' })
      .isFloat({ min: 0 }).withMessage('Available quantity must be zero or more.')
      .custom((v) => /^\d+(\.\d{1,2})?$/.test(String(v))).withMessage('At most 2 decimal places.'),
    optionalText('note', 500, 'Note'),
  ],

  createTransfer: [
    body('batchId').isUUID().withMessage('Select a batch.'),
    body('toUserId').isUUID().withMessage('Select a recipient.'),
    optionalText('note', 500, 'Note'),
  ],

  respondTransfer: [optionalText('note', 500, 'Note'), optionalText('reason', 500, 'Reason')],

  transferList: [
    ...pageQuery,
    query('direction').optional().isIn(['all', 'incoming', 'outgoing']),
    query('status').optional().isIn(TRANSFER_STATUS),
    query('batchId').optional().isUUID(),
  ],

  recipients: [query('q').optional().isString().trim().isLength({ max: 100 })],

  adminUserList: [
    ...pageQuery,
    query('role').optional().isIn(Object.values(ROLES)),
    query('status').optional().isIn(ACCOUNT_STATUS),
  ],
  adminUserStatus: [body('status').isIn(ACCOUNT_STATUS).withMessage('Invalid account status.')],
  adminUserRole: [body('role').isIn(Object.values(ROLES)).withMessage('Invalid role.')],

  auditList: [
    ...pageQuery,
    query('action').optional().isString().trim().isLength({ max: 60 }),
    query('entityType').optional().isString().trim().isLength({ max: 40 }),
    query('from').optional().isISO8601(),
    query('to').optional().isISO8601(),
  ],

  integrityList: [...pageQuery, query('result').optional().isIn(['PASS', 'FAIL']), query('batchId').optional().isUUID()],

  traceId: [param('traceId').isString().matches(/^[A-Za-z0-9_-]{12,32}$/).withMessage('Invalid traceability code.')],
};
