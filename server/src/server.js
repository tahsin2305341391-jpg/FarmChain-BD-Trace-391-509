'use strict';

const config = require('./config/env');
const app = require('./app');
const { pool } = require('./config/db');

async function start() {
  // Fail fast if the database is unreachable.
  await pool.query('SELECT 1');
  const server = app.listen(config.port, () => {
    console.log(`FarmChain Trace API listening on port ${config.port} (${config.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(() => pool.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
