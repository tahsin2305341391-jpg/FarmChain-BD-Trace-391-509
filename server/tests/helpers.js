'use strict';

const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/config/db');
const { hashPassword } = require('../src/services/auth.service');
const userRepo = require('../src/repositories/user.repository');

const api = () => request(app);
const PASSWORD = 'Passw0rd!23';
let counter = 0;

/** Remove all rows (keeps schema). TRUNCATE is not blocked by the append-only row trigger. */
async function resetDb() {
  await pool.query(`TRUNCATE audit_logs, integrity_checks, product_movements, custody_events,
    custody_transfers, batches, products, users RESTART IDENTITY CASCADE`);
  await pool.query('ALTER SEQUENCE batch_code_seq RESTART WITH 1');
}

/** Register a user through the real API and return { user, token }. */
async function registerUser(role, overrides = {}) {
  counter += 1;
  const body = {
    fullName: `${role[0]}${role.slice(1).toLowerCase()} User ${counter}`,
    email: `${role.toLowerCase()}${counter}@test.example.com`,
    password: PASSWORD,
    role,
    organizationName: `${role} Org ${counter}`,
    phone: '+8801700000000',
    location: 'Dhaka',
    ...overrides,
  };
  const res = await api().post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { user: res.body.data.user, token: res.body.data.token, password: body.password, email: body.email };
}

/** Admins cannot self-register; create directly (as the create-admin script does) and log in. */
async function createAdmin() {
  counter += 1;
  const email = `admin${counter}@test.example.com`;
  await userRepo.create(pool, {
    fullName: 'Test Admin', email, passwordHash: await hashPassword(PASSWORD), role: 'ADMIN',
    organizationName: null, phone: null, location: null, status: 'ACTIVE',
  });
  const res = await api().post('/api/auth/login').send({ email, password: PASSWORD });
  return { user: res.body.data.user, token: res.body.data.token };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function createProduct(farmer, overrides = {}) {
  const res = await api().post('/api/products').set(auth(farmer.token))
    .send({ name: `Rice ${counter += 1}`, category: 'Grain', variety: 'BRRI-28', ...overrides });
  if (res.status !== 201) throw new Error(`product failed: ${JSON.stringify(res.body)}`);
  return res.body.data;
}

async function createBatch(farmer, overrides = {}) {
  const product = overrides.productId ? { id: overrides.productId } : await createProduct(farmer);
  const res = await api().post('/api/batches').set(auth(farmer.token)).send({
    productId: product.id,
    quantity: 500,
    unit: 'KG',
    harvestDate: new Date(Date.now() - 86400000 * 3).toISOString().slice(0, 10),
    originFarm: 'Test Farm',
    originLocation: 'Bogura, Rajshahi',
    notes: 'Test batch',
    ...overrides,
  });
  if (res.status !== 201) throw new Error(`batch failed: ${JSON.stringify(res.body)}`);
  return res.body.data;
}

async function requestTransfer(sender, batchId, recipientId) {
  return api().post('/api/transfers').set(auth(sender.token)).send({ batchId, toUserId: recipientId, note: 'Please accept' });
}

/** Moves a fresh batch all the way to a retailer. Returns { batch, farmer, distributor, retailer }. */
async function batchAtRetailer() {
  const farmer = await registerUser('FARMER');
  const distributor = await registerUser('DISTRIBUTOR');
  const retailer = await registerUser('RETAILER');
  const batch = await createBatch(farmer);
  const t1 = await requestTransfer(farmer, batch.id, distributor.user.id);
  await api().post(`/api/transfers/${t1.body.data.id}/accept`).set(auth(distributor.token)).send({});
  const t2 = await requestTransfer(distributor, batch.id, retailer.user.id);
  await api().post(`/api/transfers/${t2.body.data.id}/accept`).set(auth(retailer.token)).send({});
  return { batch, farmer, distributor, retailer };
}

/** Simulate an attacker editing history directly in the DB (bypassing the append-only trigger). */
async function tamper(sql, params) {
  const client = await pool.connect();
  try {
    await client.query('ALTER TABLE custody_events DISABLE TRIGGER custody_events_append_only');
    await client.query(sql, params);
  } finally {
    await client.query('ALTER TABLE custody_events ENABLE TRIGGER custody_events_append_only');
    client.release();
  }
}

module.exports = {
  api, pool, PASSWORD, resetDb, registerUser, createAdmin, auth, createProduct, createBatch, requestTransfer, batchAtRetailer, tamper,
};
