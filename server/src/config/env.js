'use strict';

/**
 * Centralised, validated environment configuration.
 * The application refuses to start when a required secret is missing,
 * so misconfiguration is caught at boot instead of at runtime.
 */
const path = require('path');
const dotenv = require('dotenv');

const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
dotenv.config({ path: path.resolve(__dirname, '../../', envFile), quiet: true });

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

function bool(name, fallback = false) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32 || jwtSecret.startsWith('CHANGE_ME')) {
  throw new Error('JWT_SECRET must be a random string of at least 32 characters.');
}

const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Number of reverse proxies in front of the API (Render/Railway: 1). Used for client IPs in rate limiting.
function trustProxy() {
  const raw = (process.env.TRUST_PROXY ?? '1').trim().toLowerCase();
  if (raw === 'false' || raw === '0') return false;
  const n = Number.parseInt(raw, 10);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

// Production safety: refuse to start with development fallbacks that would break CORS or QR codes.
if (nodeEnv === 'production') {
  if (!process.env.CLIENT_URL || !process.env.CLIENT_URL.trim()) {
    throw new Error('CLIENT_URL must be set in production (the deployed frontend URL, e.g. https://farmchain-trace.vercel.app).');
  }
  if (clientUrls.some((u) => /localhost|127\.0\.0\.1/.test(u))) {
    console.warn('[config] WARNING: CLIENT_URL points to localhost in production.');
  }
  const qrBase = process.env.PUBLIC_APP_URL || clientUrls[0];
  if (/localhost|127\.0\.0\.1/.test(qrBase)) {
    console.warn('[config] WARNING: PUBLIC_APP_URL points to localhost - generated QR codes will not work for consumers.');
  }
}

const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: Number.parseInt(process.env.PORT, 10) || 5000,
  databaseUrl: required('DATABASE_URL'),
  databaseSsl: bool('DATABASE_SSL', false),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  bcryptSaltRounds: Math.min(Math.max(Number.parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 12, 4), 15),
  clientUrls,
  publicAppUrl: (process.env.PUBLIC_APP_URL || clientUrls[0]).replace(/\/+$/, ''),
  requireAdminApproval: bool('REQUIRE_ADMIN_APPROVAL', false),
  trustProxy: trustProxy(),
};

module.exports = config;
