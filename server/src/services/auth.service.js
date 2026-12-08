'use strict';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { SELF_REGISTER_ROLES } = require('../utils/constants');
const userRepo = require('../repositories/user.repository');
const audit = require('./audit.service');

// Pre-computed hash used to equalise response time when the email does not exist
// (mitigates user-enumeration through timing differences).
const DUMMY_HASH = bcrypt.hashSync(
  'farmchain-timing-equaliser',
  config.bcryptSaltRounds
);

function hashPassword(plain) {
  return bcrypt.hash(plain, config.bcryptSaltRounds);
}

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    issuer: 'farmchain-trace',
  });
}

function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret, { issuer: 'farmchain-trace' });
}

async function register(input, ip) {
  if (!SELF_REGISTER_ROLES.includes(input.role)) {
    throw ApiError.badRequest('Invalid role for self-registration.');
  }
  const email = input.email.trim().toLowerCase();
  const existing = await userRepo.findByEmailWithPassword(pool, email);
  if (existing) throw ApiError.conflict('An account with this email already exists.');

  const passwordHash = await hashPassword(input.password);
  const status = config.requireAdminApproval ? 'PENDING' : 'ACTIVE';
  const user = await userRepo.create(pool, {
    fullName: input.fullName.trim(),
    email,
    passwordHash,
    role: input.role,
    organizationName: input.organizationName || null,
    phone: input.phone || null,
    location: input.location || null,
    status,
  });
  await audit.record(pool, {
    actorId: user.id, action: 'USER_REGISTERED', entityType: 'USER', entityId: user.id,
    details: { role: user.role, status }, ipAddress: ip,
  });

  if (status !== 'ACTIVE') {
    return { user, token: null, message: 'Registration successful. Your account is awaiting administrator approval.' };
  }
  return { user, token: signToken(user), message: 'Registration successful.' };
}

async function login({ email, password }, ip) {
  const normalised = String(email).trim().toLowerCase();
  const row = await userRepo.findByEmailWithPassword(pool, normalised);
  const valid = await bcrypt.compare(password, row ? row.password_hash : DUMMY_HASH);

  if (!row || !valid) {
    audit.recordSafe({
      actorId: row ? row.id : null, action: 'LOGIN_FAILED', entityType: 'USER', entityId: row ? row.id : null,
      details: { email: normalised }, ipAddress: ip,
    });
    throw ApiError.unauthorized('Invalid email or password.');
  }
  if (row.status === 'PENDING') throw ApiError.forbidden('Your account is awaiting administrator approval.');
  if (row.status === 'SUSPENDED') throw ApiError.forbidden('Your account has been suspended. Please contact the administrator.');

  await userRepo.touchLastLogin(pool, row.id);
  await audit.record(pool, { actorId: row.id, action: 'LOGIN_SUCCESS', entityType: 'USER', entityId: row.id, ipAddress: ip });
  const user = userRepo.toUser(row);
  return { user, token: signToken(user) };
}

module.exports = { hashPassword, signToken, verifyToken, register, login };
