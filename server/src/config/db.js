'use strict';

const { Pool, types } = require('pg');
const config = require('./env');

// Return DATE columns as plain 'YYYY-MM-DD' strings (no timezone shifting).
types.setTypeParser(1082, (value) => value);
// Return NUMERIC as string to avoid floating point rounding; services format explicitly.
types.setTypeParser(1700, (value) => value);

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : false,
  max: config.isTest ? 5 : 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  // An idle client errored (e.g. DB restart). Log it; the pool will recreate clients.
  console.error('[db] unexpected idle client error:', err.message);
});

/** Run a single parameterised query on the pool. */
function query(text, params) {
  return pool.query(text, params);
}

/**
 * Run `fn(client)` inside a BEGIN/COMMIT block on a dedicated client.
 * Any thrown error rolls the whole transaction back, so multi-step
 * operations (e.g. accepting a transfer) never leave partial updates.
 */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('[db] rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
