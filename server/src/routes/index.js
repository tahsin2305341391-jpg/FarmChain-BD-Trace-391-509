'use strict';

const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { loginLimiter, registerLimiter, publicLimiter } = require('../middleware/rateLimit');
const v = require('../validators');
const c = require('../controllers');
const { ROLES } = require('../utils/constants');
const { isUuid } = require('../utils/ids');
const ApiError = require('../utils/ApiError');

const { FARMER, DISTRIBUTOR, RETAILER, ADMIN } = ROLES;
const router = Router();
// Validates the :id route parameter without touching req.body.
const id = (req, res, next) => (isUuid(req.params.id) ? next() : next(ApiError.badRequest('Invalid identifier.')));

// ---------- Health ----------
router.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } }));

// ---------- Public (no authentication) ----------
router.get('/public/stats', publicLimiter, c.publicApi.stats);
router.get('/public/trace/:traceId', publicLimiter, validate(v.traceId), c.publicApi.trace);
router.get('/public/trace/:traceId/verify', publicLimiter, validate(v.traceId), c.publicApi.verify);

// ---------- Authentication ----------
router.post('/auth/register', registerLimiter, validate(v.register), c.auth.register);
router.post('/auth/login', loginLimiter, validate(v.login), c.auth.login);
router.get('/auth/me', authenticate, c.auth.me);

// Unknown paths outside the protected groups get a 404 (not a misleading 401).
const PROTECTED_PREFIXES = ['/profile', '/users', '/dashboard', '/products', '/batches', '/transfers', '/admin'];
router.use((req, res, next) => (
  PROTECTED_PREFIXES.some((p) => req.path === p || req.path.startsWith(`${p}/`))
    ? next()
    : next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`))
));

// Everything below requires a valid JWT.
router.use(authenticate);

// ---------- Profile & dashboard ----------
router.get('/profile', c.profile.get);
router.put('/profile', validate(v.updateProfile), c.profile.update);
router.put('/profile/password', validate(v.changePassword), c.profile.changePassword);
router.get('/users/recipients', authorize(FARMER, DISTRIBUTOR), validate(v.recipients), c.profile.recipients);
router.get('/dashboard', c.dashboard.get);

// ---------- Products (farmer catalogue) ----------
router.get('/products', authorize(FARMER, ADMIN), validate(v.productList), c.products.list);
router.post('/products', authorize(FARMER), validate(v.product), c.products.create);
router.get('/products/:id', authorize(FARMER, ADMIN), id, c.products.get);
router.put('/products/:id', authorize(FARMER), id, validate(v.product), c.products.update);
router.patch('/products/:id/status', authorize(FARMER, ADMIN), id, validate(v.productStatus), c.products.setStatus);

// ---------- Batches ----------
router.get('/batches', validate(v.batchList), c.batches.list);
router.post('/batches', authorize(FARMER), validate(v.createBatch), c.batches.create);
router.get('/batches/:id', id, c.batches.get);
router.put('/batches/:id', authorize(FARMER), id, validate(v.updateBatch), c.batches.update);
router.get('/batches/:id/events', id, c.batches.timeline);
router.get('/batches/:id/verify', id, c.batches.verify);
router.get('/batches/:id/movements', id, c.batches.listMovements);
router.post('/batches/:id/movements', authorize(DISTRIBUTOR), id, validate(v.movement), c.batches.recordMovement);
router.patch('/batches/:id/availability', authorize(RETAILER), id, validate(v.availability), c.batches.updateAvailability);
router.post('/batches/:id/qr', authorize(RETAILER), id, c.batches.generateQr);
router.get('/batches/:id/qr', id, c.batches.getQr);

// ---------- Custody transfers ----------
router.get('/transfers', validate(v.transferList), c.transfers.list);
router.post('/transfers', authorize(FARMER, DISTRIBUTOR), validate(v.createTransfer), c.transfers.create);
router.get('/transfers/:id', id, c.transfers.get);
router.post('/transfers/:id/accept', authorize(DISTRIBUTOR, RETAILER), id, validate(v.respondTransfer), c.transfers.accept);
router.post('/transfers/:id/reject', authorize(DISTRIBUTOR, RETAILER), id, validate(v.respondTransfer), c.transfers.reject);
router.post('/transfers/:id/cancel', authorize(FARMER, DISTRIBUTOR), id, validate(v.respondTransfer), c.transfers.cancel);

// ---------- Administration ----------
router.get('/admin/users', authorize(ADMIN), validate(v.adminUserList), c.admin.listUsers);
router.patch('/admin/users/:id/status', authorize(ADMIN), id, validate(v.adminUserStatus), c.admin.setUserStatus);
router.patch('/admin/users/:id/role', authorize(ADMIN), id, validate(v.adminUserRole), c.admin.setUserRole);
router.get('/admin/audit-logs', authorize(ADMIN), validate(v.auditList), c.admin.auditLogs);
router.get('/admin/integrity-checks', authorize(ADMIN), validate(v.integrityList), c.admin.integrityChecks);
router.post('/admin/integrity/verify-all', authorize(ADMIN), c.admin.verifyAll);

module.exports = router;
