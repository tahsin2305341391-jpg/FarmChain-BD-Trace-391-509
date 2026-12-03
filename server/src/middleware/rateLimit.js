'use strict';

const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const config = require('../config/env');

const skip = () => config.isTest;
const message = (msg) => ({ success: false, message: msg });

/**
 * Brute-force protection for login.
 * - Only FAILED attempts count (successful logins are skipped), and
 * - the key is IP + email, so many students behind one campus/Wi-Fi IP (NAT)
 *   do not lock each other out, while guessing one account's password is limited.
 */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip || '')}:${String(req.body?.email || '').trim().toLowerCase()}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip,
  message: message('Too many failed login attempts for this account. Please wait 15 minutes and try again.'),
});

/** Limits automated account creation from a single IP. */
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip,
  message: message('Too many registrations from this network. Please try again later.'),
});

/** Protection for anonymous public traceability endpoints. */
const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip,
  message: message('Too many requests. Please slow down.'),
});

module.exports = { loginLimiter, registerLimiter, publicLimiter };
