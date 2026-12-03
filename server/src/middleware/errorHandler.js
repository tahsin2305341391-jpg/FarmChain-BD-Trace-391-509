'use strict';

const config = require('../config/env');
const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/** Translate known PostgreSQL error codes into safe client errors. */
function fromPostgres(err) {
  switch (err.code) {
    case '23505': return ApiError.conflict('A record with the same unique value already exists.');
    case '23503': return ApiError.conflict('The operation references a record that does not exist or is still in use.');
    case '23514': return ApiError.unprocessable('The data violates a validation rule.');
    case '22P02': return ApiError.badRequest('Invalid identifier or value format.');
    case '23001': return ApiError.conflict('Historical custody records cannot be modified or deleted.');
    default: return null;
  }
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let error = err;
  if (!(error instanceof ApiError)) {
    if (err.type === 'entity.parse.failed') error = ApiError.badRequest('Malformed JSON request body.');
    else if (err.type === 'entity.too.large') error = new ApiError(413, 'Request body is too large.');
    else error = fromPostgres(err) || null;
  }

  if (!error) {
    // Unexpected error: log details server-side, return a generic message.
    console.error('[error]', err);
    return res.status(500).json({
      success: false,
      message: 'An unexpected error occurred. Please try again later.',
      ...(config.isProduction ? {} : { debug: err.message }),
    });
  }

  if (error.statusCode >= 500) console.error('[error]', err);
  return res.status(error.statusCode).json({
    success: false,
    message: error.message,
    ...(error.details ? { errors: error.details } : {}),
  });
}

module.exports = { notFound, errorHandler };
