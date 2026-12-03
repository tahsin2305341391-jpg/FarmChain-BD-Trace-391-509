'use strict';

/**
 * Demo data seeder (OPTIONAL - for presentations and local testing).
 *
 * All data is created through the real service layer, so every batch has a
 * genuine SHA-256 custody chain - nothing is inserted "by hand".
 *
 *   DEMO_PASSWORD='Demo-pass-2026' npm run seed:demo
 *
 * Creates demo accounts (farmer1@demo.farmchain.local, ...) that all share
 * DEMO_PASSWORD. Refuses to run in production unless --allow-production is
 * passed, and refuses to run twice.
 */
const config = require('../config/env');
const { pool } = require('../config/db');
const { hashPassword } = require('../services/auth.service');
const userRepo = require('../repositories/user.repository');
const productService = require('../services/product.service');
const batchService = require('../services/batch.service');
const transferService = require('../services/transfer.service');

const DOMAIN = 'demo.farmchain.local';

const USERS = [
  { key: 'farmer1', role: 'FARMER', fullName: 'Abdul Karim', organizationName: 'Karim Agro Farm', location: 'Bogura Sadar, Bogura' },
  { key: 'farmer2', role: 'FARMER', fullName: 'Rahima Begum', organizationName: 'Green Valley Organic Farm', location: 'Sreemangal, Moulvibazar' },
  { key: 'distributor1', role: 'DISTRIBUTOR', fullName: 'Shafiqul Islam', organizationName: 'Northern Agro Logistics', location: 'Tejgaon, Dhaka' },
  { key: 'distributor2', role: 'DISTRIBUTOR', fullName: 'Nusrat Jahan', organizationName: 'Delta Fresh Distribution', location: 'Chattogram' },
  { key: 'retailer1', role: 'RETAILER', fullName: 'Mahmud Hasan', organizationName: 'Fresh Basket Superstore', location: 'Dhanmondi, Dhaka' },
  { key: 'retailer2', role: 'RETAILER', fullName: 'Farzana Akter', organizationName: 'Daily Bazar Mart', location: 'Mirpur, Dhaka' },
];

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

async function main() {
  if (config.isProduction && !process.argv.includes('--allow-production')) {
    throw new Error('Refusing to seed demo data in production. Pass --allow-production if you really intend to.');
  }
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error('Set DEMO_PASSWORD (min 8 characters with letters and numbers) before seeding.');
  }
  if (await userRepo.findByEmailWithPassword(pool, `farmer1@${DOMAIN}`)) {
    throw new Error('Demo data already exists. Nothing to do.');
  }

  const passwordHash = await hashPassword(password);
  const u = {};
  for (const def of USERS) {
    // eslint-disable-next-line no-await-in-loop
    u[def.key] = await userRepo.create(pool, {
      ...def, email: `${def.key}@${DOMAIN}`, passwordHash, phone: null, status: 'ACTIVE',
    });
  }
  const ip = '127.0.0.1';

  // Product catalogues
  const rice = await productService.create(u.farmer1, { name: 'Boro Rice', category: 'Grain', variety: 'BRRI dhan28', description: 'Premium boro season paddy.' }, ip);
  const potato = await productService.create(u.farmer1, { name: 'Potato', category: 'Vegetable', variety: 'Diamond', description: null }, ip);
  const tea = await productService.create(u.farmer2, { name: 'Green Tea Leaves', category: 'Tea', variety: 'BT-2', description: 'Hand-plucked two leaves and a bud.' }, ip);
  const tomato = await productService.create(u.farmer2, { name: 'Tomato', category: 'Vegetable', variety: 'BARI Tomato-15', description: null }, ip);

  // 1) Full journey: farm -> distributor -> retailer, with movements, availability and QR.
  const b1 = await batchService.create(u.farmer1, {
    productId: rice.id, quantity: 1200, unit: 'KG', harvestDate: daysAgo(12),
    originFarm: 'Karim Agro Farm - Plot 4', originLocation: 'Bogura Sadar, Bogura', notes: 'Sun-dried, moisture 13%.',
  }, ip);
  let t = await transferService.create(u.farmer1, { batchId: b1.id, toUserId: u.distributor1.id, note: 'Ready for pickup.' }, ip);
  await transferService.accept(u.distributor1, t.id, { note: 'Received in good condition.' }, ip);
  await batchService.recordMovement(u.distributor1, b1.id, { movementType: 'PICKED_UP', location: 'Bogura Sadar, Bogura', note: 'Loaded on truck DHK-METRO-11' }, ip);
  await batchService.recordMovement(u.distributor1, b1.id, { movementType: 'AT_WAREHOUSE', location: 'Tejgaon Warehouse, Dhaka', note: null }, ip);
  t = await transferService.create(u.distributor1, { batchId: b1.id, toUserId: u.retailer1.id, note: 'Delivery scheduled.' }, ip);
  await transferService.accept(u.retailer1, t.id, {}, ip);
  await batchService.updateAvailability(u.retailer1, b1.id, { availabilityStatus: 'LOW_STOCK', availableQuantity: 150, note: 'Selling fast.' }, ip);
  await batchService.generateQr(u.retailer1, b1.id, ip);

  // 2) A rejected transfer followed by a successful one.
  const b2 = await batchService.create(u.farmer2, {
    productId: tea.id, quantity: 80, unit: 'KG', harvestDate: daysAgo(5),
    originFarm: 'Green Valley Tea Garden', originLocation: 'Sreemangal, Moulvibazar', notes: null,
  }, ip);
  t = await transferService.create(u.farmer2, { batchId: b2.id, toUserId: u.distributor2.id }, ip);
  await transferService.reject(u.distributor2, t.id, { reason: 'No cold-chain capacity this week.' }, ip);
  t = await transferService.create(u.farmer2, { batchId: b2.id, toUserId: u.distributor1.id }, ip);
  await transferService.accept(u.distributor1, t.id, {}, ip);
  await batchService.recordMovement(u.distributor1, b2.id, { movementType: 'IN_TRANSIT', location: 'Dhaka-Sylhet Highway', note: null }, ip);

  // 3) A batch with a pending request waiting for the distributor.
  const b3 = await batchService.create(u.farmer1, {
    productId: potato.id, quantity: 50, unit: 'SACK', harvestDate: daysAgo(3),
    originFarm: 'Karim Agro Farm - Plot 1', originLocation: 'Bogura Sadar, Bogura', notes: '50 kg sacks.',
  }, ip);
  await transferService.create(u.farmer1, { batchId: b3.id, toUserId: u.distributor2.id, note: 'Please confirm pickup date.' }, ip);

  // 4) A batch still at the farm.
  await batchService.create(u.farmer2, {
    productId: tomato.id, quantity: 300, unit: 'CRATE', harvestDate: daysAgo(1),
    originFarm: 'Green Valley Organic Farm', originLocation: 'Sreemangal, Moulvibazar', notes: null,
  }, ip);

  console.log('Demo data created. Accounts (password = DEMO_PASSWORD):');
  for (const def of USERS) console.log(`  ${def.role.padEnd(12)} ${def.key}@${DOMAIN}`);
  console.log(`Public trace page of the fully-traced rice batch: ${batchService.traceUrlFor(b1.publicTraceId)}`);
}

main()
  .then(() => pool.end())
  .catch((err) => {
    console.error(`seed:demo failed: ${err.message}`);
    pool.end().finally(() => process.exit(1));
  });
