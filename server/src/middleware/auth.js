'use strict';

const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const userRepo = require('../repositories/user.repository');
const { verifyToken } = require('../services/auth.service');

/**
 * Verifies the "Authorization: Bearer <JWT>" header and loads the user.
 * The user is re-read from the database on every request so that role
 * changes and suspensions take effect immediately (not only at token expiry).
 */
async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(ApiError.unauthorized());

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Your session has expired. Please log in again.' : 'Invalid authentication token.';
    return next(ApiError.unauthorized(msg));
  }

  const user = await userRepo.findById(pool, payload.sub);
  if (!user) return next(ApiError.unauthorized('Account no longer exists.'));
  if (user.status !== 'ACTIVE') return next(ApiError.unauthorized('Your account is not active.'));
  req.user = user;
  return next();
}

/** Role-based authorization guard: authorize('FARMER', 'ADMIN') */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    return next();
  };
}

module.exports = { authenticate, authorize };
