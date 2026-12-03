'use strict';

const { validationResult, matchedData } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Runs a list of express-validator chains, then either rejects the request
 * with 422 + field errors, or replaces req.body with ONLY the validated
 * fields (mass-assignment protection). Validated query values are exposed
 * on req.validQuery because Express 5 makes req.query read-only.
 */
function validate(chains) {
  return async (req, res, next) => {
    await Promise.all(chains.map((chain) => chain.run(req)));
    const result = validationResult(req);
    if (!result.isEmpty()) {
      const fields = {};
      for (const err of result.array()) {
        if (err.type === 'field' && !fields[err.path]) fields[err.path] = err.msg;
      }
      return next(ApiError.unprocessable('Please correct the highlighted fields.', fields));
    }
    req.body = matchedData(req, { locations: ['body'], includeOptionals: true });
    req.validQuery = matchedData(req, { locations: ['query'], includeOptionals: false });
    return next();
  };
}

module.exports = { validate };
