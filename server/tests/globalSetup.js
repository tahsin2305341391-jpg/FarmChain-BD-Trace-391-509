'use strict';

/** Runs once before the whole suite: apply migrations to the TEST database. */
module.exports = async () => {
  process.env.NODE_ENV = 'test';
  const config = require('../src/config/env'); // eslint-disable-line global-require
  if (!/test/i.test(config.databaseUrl)) {
    throw new Error('Refusing to run tests: DATABASE_URL in .env.test must point to a database whose name contains "test".');
  }
  const { runMigrations } = require('../src/db/migrate'); // eslint-disable-line global-require
  const { pool } = require('../src/config/db'); // eslint-disable-line global-require
  await runMigrations({ silent: true });
  await pool.end();
};
