'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Behind Render/Railway proxies: trust N proxy hops (TRUST_PROXY, default 1) so req.ip and rate limiting work.
app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    // Allow non-browser clients (curl, health checks) that send no Origin header.
    if (!origin || config.clientUrls.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
}));
app.use(express.json({ limit: '100kb' }));

if (!config.isTest) {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`));
    next();
  });
}

app.get('/', (req, res) => res.json({ success: true, data: { name: 'FarmChain Trace API', docs: '/api/health' } }));
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
