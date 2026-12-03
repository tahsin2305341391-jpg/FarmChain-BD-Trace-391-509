'use strict';

const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');
const productRepo = require('../repositories/product.repository');
const audit = require('./audit.service');

function clean(input) {
  return {
    name: input.name.trim(),
    category: input.category.trim(),
    variety: input.variety ? input.variety.trim() : null,
    description: input.description ? input.description.trim() : null,
  };
}

async function create(user, input, ip) {
  const product = await productRepo.create(pool, { farmerId: user.id, ...clean(input) });
  await audit.record(pool, {
    actorId: user.id, action: 'PRODUCT_CREATED', entityType: 'PRODUCT', entityId: product.id,
    details: { name: product.name }, ipAddress: ip,
  });
  return product;
}

async function getAccessible(user, id) {
  const product = await productRepo.findById(pool, id);
  if (!product) throw ApiError.notFound('Product not found.');
  if (user.role !== ROLES.ADMIN && product.farmerId !== user.id) throw ApiError.notFound('Product not found.');
  return product;
}

async function update(user, id, input, ip) {
  const product = await getAccessible(user, id);
  if (product.farmerId !== user.id) throw ApiError.forbidden('Only the owning farmer can edit this product.');
  const updated = await productRepo.update(pool, id, clean(input));
  await audit.record(pool, {
    actorId: user.id, action: 'PRODUCT_UPDATED', entityType: 'PRODUCT', entityId: id,
    details: { name: updated.name }, ipAddress: ip,
  });
  return updated;
}

async function setActive(user, id, isActive, ip) {
  await getAccessible(user, id);
  const updated = await productRepo.setActive(pool, id, isActive);
  await audit.record(pool, {
    actorId: user.id, action: isActive ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED', entityType: 'PRODUCT', entityId: id,
    details: { name: updated.name }, ipAddress: ip,
  });
  return updated;
}

async function list(user, filters) {
  const farmerId = user.role === ROLES.ADMIN ? filters.farmerId : user.id;
  return productRepo.list(pool, { ...filters, farmerId });
}

module.exports = { create, getAccessible, update, setActive, list };
