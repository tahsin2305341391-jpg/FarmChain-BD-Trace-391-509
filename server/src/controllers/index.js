'use strict';

/**
 * HTTP controllers: translate requests into service calls and shape JSON
 * responses ({ success, data, message }). No business logic lives here.
 * Express 5 forwards rejected promises to the error handler automatically.
 */
const { parsePagination, paginated } = require('../utils/pagination');
const { clientIp } = require('../utils/format');
const authService = require('../services/auth.service');
const userService = require('../services/user.service');
const productService = require('../services/product.service');
const batchService = require('../services/batch.service');
const transferService = require('../services/transfer.service');
const integrityService = require('../services/integrity.service');
const publicService = require('../services/public.service');
const dashboardService = require('../services/dashboard.service');
const auditRepo = require('../repositories/audit.repository');
const { pool } = require('../config/db');

const ok = (res, data, message, status = 200) => res.status(status).json({ success: true, ...(message ? { message } : {}), data });

// ------------------------------- Auth --------------------------------------
const auth = {
  async register(req, res) {
    const result = await authService.register(req.body, clientIp(req));
    ok(res, { user: result.user, token: result.token }, result.message, 201);
  },
  async login(req, res) {
    const result = await authService.login(req.body, clientIp(req));
    ok(res, result, 'Login successful.');
  },
  async me(req, res) {
    ok(res, { user: req.user });
  },
};

// ------------------------------ Profile ------------------------------------
const profile = {
  async get(req, res) {
    ok(res, await userService.getProfile(req.user.id));
  },
  async update(req, res) {
    ok(res, await userService.updateProfile(req.user.id, req.body, clientIp(req)), 'Profile updated.');
  },
  async changePassword(req, res) {
    await userService.changePassword(req.user.id, req.body, clientIp(req));
    ok(res, null, 'Password changed successfully.');
  },
  async recipients(req, res) {
    ok(res, await userService.listRecipients(req.user, req.validQuery.q));
  },
};

// ------------------------------ Products -----------------------------------
const products = {
  async list(req, res) {
    const pg = parsePagination(req.validQuery);
    const active = req.validQuery.active === undefined ? undefined : req.validQuery.active === 'true';
    const result = await productService.list(req.user, { ...pg, q: req.validQuery.q, isActive: active, farmerId: req.validQuery.farmerId });
    ok(res, paginated(result.items, result.total, pg));
  },
  async create(req, res) {
    ok(res, await productService.create(req.user, req.body, clientIp(req)), 'Product added to your catalogue.', 201);
  },
  async get(req, res) {
    ok(res, await productService.getAccessible(req.user, req.params.id));
  },
  async update(req, res) {
    ok(res, await productService.update(req.user, req.params.id, req.body, clientIp(req)), 'Product updated.');
  },
  async setStatus(req, res) {
    const product = await productService.setActive(req.user, req.params.id, req.body.isActive, clientIp(req));
    ok(res, product, product.isActive ? 'Product activated.' : 'Product deactivated.');
  },
};

// ------------------------------- Batches -----------------------------------
const batches = {
  async list(req, res) {
    const pg = parsePagination(req.validQuery);
    const { scope, status, availability, q } = req.validQuery;
    const result = await batchService.list(req.user, { ...pg, scope, status, availability, q });
    ok(res, paginated(result.items, result.total, pg));
  },
  async create(req, res) {
    ok(res, await batchService.create(req.user, req.body, clientIp(req)), 'Batch registered and recorded in the custody chain.', 201);
  },
  async get(req, res) {
    ok(res, await batchService.getAccessibleBatch(req.user, req.params.id));
  },
  async update(req, res) {
    ok(res, await batchService.update(req.user, req.params.id, req.body, clientIp(req)), 'Batch details updated.');
  },
  async timeline(req, res) {
    ok(res, await batchService.getTimeline(req.user, req.params.id));
  },
  async verify(req, res) {
    await batchService.getAccessibleBatch(req.user, req.params.id);
    const source = req.user.role === 'ADMIN' ? 'ADMIN' : 'USER';
    ok(res, await integrityService.verifyBatch(req.params.id, { source, userId: req.user.id }));
  },
  async listMovements(req, res) {
    ok(res, await batchService.listMovements(req.user, req.params.id));
  },
  async recordMovement(req, res) {
    ok(res, await batchService.recordMovement(req.user, req.params.id, req.body, clientIp(req)), 'Movement recorded.', 201);
  },
  async updateAvailability(req, res) {
    ok(res, await batchService.updateAvailability(req.user, req.params.id, req.body, clientIp(req)), 'Availability updated.');
  },
  async generateQr(req, res) {
    ok(res, await batchService.generateQr(req.user, req.params.id, clientIp(req)), 'QR code ready.');
  },
  async getQr(req, res) {
    ok(res, await batchService.getQr(req.user, req.params.id));
  },
};

// ------------------------------ Transfers ----------------------------------
const transfers = {
  async list(req, res) {
    const pg = parsePagination(req.validQuery);
    const { direction, status, batchId, q } = req.validQuery;
    const result = await transferService.list(req.user, { ...pg, direction, status, batchId, q });
    ok(res, paginated(result.items, result.total, pg));
  },
  async get(req, res) {
    ok(res, await transferService.getById(req.user, req.params.id));
  },
  async create(req, res) {
    ok(res, await transferService.create(req.user, req.body, clientIp(req)), 'Transfer request sent.', 201);
  },
  async accept(req, res) {
    ok(res, await transferService.accept(req.user, req.params.id, req.body, clientIp(req)), 'Transfer accepted. You are now the custodian of this batch.');
  },
  async reject(req, res) {
    ok(res, await transferService.reject(req.user, req.params.id, req.body, clientIp(req)), 'Transfer rejected.');
  },
  async cancel(req, res) {
    ok(res, await transferService.cancel(req.user, req.params.id, req.body, clientIp(req)), 'Transfer cancelled.');
  },
};

// ------------------------------ Dashboard ----------------------------------
const dashboard = {
  async get(req, res) {
    ok(res, await dashboardService.getDashboard(req.user));
  },
};

// ------------------------------- Public ------------------------------------
const publicApi = {
  async trace(req, res) {
    ok(res, await publicService.getTrace(req.params.traceId));
  },
  async verify(req, res) {
    ok(res, await publicService.verify(req.params.traceId));
  },
  async stats(req, res) {
    ok(res, await publicService.getStats());
  },
};

// -------------------------------- Admin ------------------------------------
const admin = {
  async listUsers(req, res) {
    const pg = parsePagination(req.validQuery);
    const { role, status, q } = req.validQuery;
    const result = await userService.listUsers({ ...pg, role, status, q });
    ok(res, paginated(result.items, result.total, pg));
  },
  async setUserStatus(req, res) {
    ok(res, await userService.setStatus(req.user, req.params.id, req.body.status, clientIp(req)), 'Account status updated.');
  },
  async setUserRole(req, res) {
    ok(res, await userService.setRole(req.user, req.params.id, req.body.role, clientIp(req)), 'User role updated.');
  },
  async auditLogs(req, res) {
    const pg = parsePagination(req.validQuery, { defaultLimit: 25 });
    const { action, entityType, q, from, to } = req.validQuery;
    const result = await auditRepo.list(pool, { ...pg, action, entityType, q, from, to });
    ok(res, { ...paginated(result.items, result.total, pg), actions: await auditRepo.distinctActions(pool) });
  },
  async integrityChecks(req, res) {
    const pg = parsePagination(req.validQuery);
    const { result, batchId } = req.validQuery;
    const data = await integrityService.listChecks({ ...pg, result, batchId });
    ok(res, paginated(data.items, data.total, pg));
  },
  async verifyAll(req, res) {
    ok(res, await integrityService.verifyAll(req.user, clientIp(req)), 'Integrity verification completed.');
  },
};

module.exports = { auth, profile, products, batches, transfers, dashboard, publicApi, admin };
