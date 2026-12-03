'use strict';

const {
  api, pool, resetDb, registerUser, createAdmin, auth, createProduct, createBatch, requestTransfer, batchAtRetailer, tamper,
} = require('./helpers');
const chain = require('../src/services/chain.service');

let farmer; let farmer2; let distributor; let distributor2; let retailer;

beforeAll(async () => {
  await resetDb();
  farmer = await registerUser('FARMER');
  farmer2 = await registerUser('FARMER');
  distributor = await registerUser('DISTRIBUTOR');
  distributor2 = await registerUser('DISTRIBUTOR');
  retailer = await registerUser('RETAILER');
});
afterAll(() => pool.end());

describe('Role-based authorization', () => {
  test('only farmers can create products and batches', async () => {
    expect((await api().post('/api/products').set(auth(distributor.token)).send({ name: 'X', category: 'Y' })).status).toBe(403);
    expect((await api().post('/api/batches').set(auth(retailer.token)).send({})).status).toBe(403);
  });

  test('non-admins cannot reach admin endpoints', async () => {
    for (const u of [farmer, distributor, retailer]) {
      // eslint-disable-next-line no-await-in-loop
      expect((await api().get('/api/admin/users').set(auth(u.token))).status).toBe(403);
    }
  });

  test('retailers cannot initiate transfers; farmers cannot accept them', async () => {
    expect((await api().post('/api/transfers').set(auth(retailer.token)).send({ batchId: farmer.user.id, toUserId: farmer.user.id })).status).toBe(403);
    expect((await api().post(`/api/transfers/${farmer.user.id}/accept`).set(auth(farmer.token)).send({})).status).toBe(403);
  });
});

describe('Products & batch registration', () => {
  test('farmer creates a product and a batch; genesis custody event is created', async () => {
    const product = await createProduct(farmer, { name: 'Aman Rice' });
    expect(product.isActive).toBe(true);
    const batch = await createBatch(farmer, { productId: product.id, quantity: 750.5 });
    expect(batch.batchCode).toMatch(/^FCT-\d{4}-\d{6}$/);
    expect(batch.publicTraceId).toMatch(/^[A-Za-z0-9_-]{16}$/);
    expect(batch).toMatchObject({ status: 'AT_FARM', quantity: '750.50', unit: 'KG', productName: 'Aman Rice', eventCount: 1 });
    expect(batch.currentCustodian.id).toBe(farmer.user.id);
    expect(batch.chainHeadHash).toMatch(/^[0-9a-f]{64}$/);

    const events = await api().get(`/api/batches/${batch.id}/events`).set(auth(farmer.token));
    expect(events.body.data).toHaveLength(1);
    expect(events.body.data[0]).toMatchObject({ eventType: 'BATCH_REGISTERED', sequenceNo: 1, previousHash: '0'.repeat(64) });
  });

  test('validates batch input (future harvest date, bad quantity, foreign product)', async () => {
    const product = await createProduct(farmer);
    const future = new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 10);
    const r1 = await api().post('/api/batches').set(auth(farmer.token)).send({
      productId: product.id, quantity: 10, unit: 'KG', harvestDate: future, originFarm: 'F', originLocation: 'L',
    });
    expect(r1.status).toBe(422);
    const r2 = await api().post('/api/batches').set(auth(farmer.token)).send({
      productId: product.id, quantity: -5, unit: 'BAGS', harvestDate: '2026-01-01', originFarm: 'Farm', originLocation: 'Loc',
    });
    expect(r2.status).toBe(422);
    expect(Object.keys(r2.body.errors)).toEqual(expect.arrayContaining(['quantity', 'unit']));
    const foreign = await createProduct(farmer2);
    const r3 = await api().post('/api/batches').set(auth(farmer.token)).send({
      productId: foreign.id, quantity: 10, unit: 'KG', harvestDate: '2026-01-01', originFarm: 'Farm', originLocation: 'Loc',
    });
    expect(r3.status).toBe(422);
  });

  test('batch retrieval is restricted to participants', async () => {
    const batch = await createBatch(farmer);
    expect((await api().get(`/api/batches/${batch.id}`).set(auth(farmer.token))).status).toBe(200);
    expect((await api().get(`/api/batches/${batch.id}`).set(auth(farmer2.token))).status).toBe(404);
    expect((await api().get(`/api/batches/${batch.id}`).set(auth(distributor.token))).status).toBe(404);
    const list = await api().get('/api/batches').set(auth(farmer.token));
    expect(list.status).toBe(200);
    expect(list.body.data.items.every((b) => b.farmer.id === farmer.user.id)).toBe(true);
  });

  test('farmer can correct details before any transfer; the change is hash-chained', async () => {
    const batch = await createBatch(farmer);
    const res = await api().put(`/api/batches/${batch.id}`).set(auth(farmer.token)).send({ quantity: 480, originLocation: 'Sherpur, Bogura' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ quantity: '480.00', originLocation: 'Sherpur, Bogura', eventCount: 2 });
    const v = await api().get(`/api/batches/${batch.id}/verify`).set(auth(farmer.token));
    expect(v.body.data.result).toBe('PASS');

    await requestTransfer(farmer, batch.id, distributor.user.id);
    const locked = await api().put(`/api/batches/${batch.id}`).set(auth(farmer.token)).send({ quantity: 1 });
    expect(locked.status).toBe(409);
  });
});

describe('Custody transfer workflow', () => {
  test('full workflow: request -> reject (custody unchanged) -> request -> accept (custody changes)', async () => {
    const batch = await createBatch(farmer);

    const t1 = await requestTransfer(farmer, batch.id, distributor.user.id);
    expect(t1.status).toBe(201);
    expect(t1.body.data.status).toBe('PENDING');

    const rej = await api().post(`/api/transfers/${t1.body.data.id}/reject`).set(auth(distributor.token)).send({ reason: 'No capacity' });
    expect(rej.status).toBe(200);
    expect(rej.body.data).toMatchObject({ status: 'REJECTED', responseNote: 'No capacity' });
    let b = (await api().get(`/api/batches/${batch.id}`).set(auth(farmer.token))).body.data;
    expect(b.currentCustodian.id).toBe(farmer.user.id);
    expect(b.status).toBe('AT_FARM');

    const t2 = await requestTransfer(farmer, batch.id, distributor2.user.id);
    expect(t2.status).toBe(201);
    const acc = await api().post(`/api/transfers/${t2.body.data.id}/accept`).set(auth(distributor2.token)).send({});
    expect(acc.status).toBe(200);
    expect(acc.body.data.status).toBe('ACCEPTED');
    b = (await api().get(`/api/batches/${batch.id}`).set(auth(distributor2.token))).body.data;
    expect(b.currentCustodian.id).toBe(distributor2.user.id);
    expect(b.status).toBe('WITH_DISTRIBUTOR');

    // Accepting/rejecting again is not possible.
    expect((await api().post(`/api/transfers/${t2.body.data.id}/accept`).set(auth(distributor2.token)).send({})).status).toBe(409);
    expect((await api().post(`/api/transfers/${t1.body.data.id}/accept`).set(auth(distributor.token)).send({})).status).toBe(409);

    const events = (await api().get(`/api/batches/${batch.id}/events`).set(auth(farmer.token))).body.data.map((e) => e.eventType);
    expect(events).toEqual(['BATCH_REGISTERED', 'TRANSFER_REQUESTED', 'TRANSFER_REJECTED', 'TRANSFER_REQUESTED', 'TRANSFER_ACCEPTED']);
  });

  test('prevents duplicate active transfer requests', async () => {
    const batch = await createBatch(farmer);
    expect((await requestTransfer(farmer, batch.id, distributor.user.id)).status).toBe(201);
    const dup = await requestTransfer(farmer, batch.id, distributor2.user.id);
    expect(dup.status).toBe(409);
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM custody_transfers WHERE batch_id = $1 AND status = 'PENDING'", [batch.id]);
    expect(rows[0].n).toBe(1);
  });

  test('blocks unauthorized transfers (non-custodian, wrong recipient role, self, wrong recipient accepting)', async () => {
    const batch = await createBatch(farmer);
    expect((await requestTransfer(farmer2, batch.id, distributor.user.id)).status).toBe(403);
    expect((await requestTransfer(farmer, batch.id, retailer.user.id)).status).toBe(422); // must go to a distributor
    expect((await requestTransfer(farmer, batch.id, farmer.user.id)).status).toBe(400);

    const t = await requestTransfer(farmer, batch.id, distributor.user.id);
    expect((await api().post(`/api/transfers/${t.body.data.id}/accept`).set(auth(distributor2.token)).send({})).status).toBe(403);
    expect((await api().post(`/api/transfers/${t.body.data.id}/reject`).set(auth(distributor2.token)).send({})).status).toBe(403);
    // A distributor who does not hold the batch cannot forward it.
    expect((await requestTransfer(distributor, batch.id, retailer.user.id)).status).toBe(403);
  });

  test('sender can cancel a pending request; custody is unchanged', async () => {
    const batch = await createBatch(farmer);
    const t = await requestTransfer(farmer, batch.id, distributor.user.id);
    expect((await api().post(`/api/transfers/${t.body.data.id}/cancel`).set(auth(distributor.token)).send({})).status).toBe(403);
    const res = await api().post(`/api/transfers/${t.body.data.id}/cancel`).set(auth(farmer.token)).send({ reason: 'Changed plan' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
    expect((await requestTransfer(farmer, batch.id, distributor.user.id)).status).toBe(201);
  });

  test('a failure mid-acceptance rolls back the whole transaction (no partial update)', async () => {
    const batch = await createBatch(farmer);
    const t = await requestTransfer(farmer, batch.id, distributor.user.id);
    const before = (await pool.query('SELECT event_count, chain_head_hash FROM batches WHERE id = $1', [batch.id])).rows[0];

    const spy = jest.spyOn(chain, 'appendEvent').mockRejectedValueOnce(new Error('simulated crash'));
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await api().post(`/api/transfers/${t.body.data.id}/accept`).set(auth(distributor.token)).send({});
    spy.mockRestore();
    quiet.mockRestore();
    expect(res.status).toBe(500);

    const after = (await pool.query('SELECT current_custodian_id, status, event_count, chain_head_hash FROM batches WHERE id = $1', [batch.id])).rows[0];
    const transfer = (await pool.query('SELECT status FROM custody_transfers WHERE id = $1', [t.body.data.id])).rows[0];
    expect(transfer.status).toBe('PENDING');
    expect(after.current_custodian_id).toBe(farmer.user.id);
    expect(after.status).toBe('AT_FARM');
    expect(after.event_count).toBe(before.event_count);
    expect(after.chain_head_hash).toBe(before.chain_head_hash);

    // And the transfer can still be accepted normally afterwards.
    expect((await api().post(`/api/transfers/${t.body.data.id}/accept`).set(auth(distributor.token)).send({})).status).toBe(200);
  });

  test('concurrent acceptances: exactly one succeeds', async () => {
    const batch = await createBatch(farmer);
    const t = await requestTransfer(farmer, batch.id, distributor.user.id);
    const results = await Promise.all([1, 2, 3].map(() => api().post(`/api/transfers/${t.body.data.id}/accept`).set(auth(distributor.token)).send({})));
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409, 409]);
    const v = await api().get(`/api/batches/${batch.id}/verify`).set(auth(distributor.token));
    expect(v.body.data.result).toBe('PASS');
  });

  test('concurrent transfer requests: only one pending transfer is created', async () => {
    const batch = await createBatch(farmer);
    const results = await Promise.all([distributor, distributor2].map((d) => requestTransfer(farmer, batch.id, d.user.id)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  test('transfer listings are scoped to the participant', async () => {
    const incoming = await api().get('/api/transfers?direction=incoming&status=PENDING').set(auth(distributor.token));
    expect(incoming.status).toBe(200);
    expect(incoming.body.data.items.every((t) => t.to.id === distributor.user.id && t.status === 'PENDING')).toBe(true);
    const recipients = await api().get('/api/users/recipients').set(auth(farmer.token));
    expect(recipients.body.data.every((u) => u.role === 'DISTRIBUTOR')).toBe(true);
    expect(JSON.stringify(recipients.body.data)).not.toMatch(/@/); // no emails exposed
  });
});

describe('Distributor movement records', () => {
  test('current distributor records movement; others cannot', async () => {
    const batch = await createBatch(farmer);
    const t = await requestTransfer(farmer, batch.id, distributor.user.id);
    await api().post(`/api/transfers/${t.body.data.id}/accept`).set(auth(distributor.token)).send({});

    const res = await api().post(`/api/batches/${batch.id}/movements`).set(auth(distributor.token))
      .send({ movementType: 'IN_TRANSIT', location: 'Dhaka-Aricha Highway', note: 'Truck 7' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ movementType: 'IN_TRANSIT', location: 'Dhaka-Aricha Highway' });
    expect((await api().post(`/api/batches/${batch.id}/movements`).set(auth(distributor2.token))
      .send({ movementType: 'IN_TRANSIT', location: 'X Y' })).status).toBe(403);
    expect((await api().post(`/api/batches/${batch.id}/movements`).set(auth(distributor.token))
      .send({ movementType: 'TELEPORTED', location: '' })).status).toBe(422);

    const list = await api().get(`/api/batches/${batch.id}/movements`).set(auth(farmer.token));
    expect(list.body.data).toHaveLength(1);
  });
});

describe('Retailer availability, QR codes and public traceability', () => {
  let ctx;
  beforeAll(async () => { ctx = await batchAtRetailer(); });

  test('batch arrives at retailer IN_STOCK with full quantity', async () => {
    const b = (await api().get(`/api/batches/${ctx.batch.id}`).set(auth(ctx.retailer.token))).body.data;
    expect(b).toMatchObject({ status: 'WITH_RETAILER', availabilityStatus: 'IN_STOCK', availableQuantity: '500.00' });
  });

  test('retailer manages availability with validation', async () => {
    const url = `/api/batches/${ctx.batch.id}/availability`;
    expect((await api().patch(url).set(auth(ctx.retailer.token)).send({ availabilityStatus: 'LOW_STOCK', availableQuantity: 9999 })).status).toBe(422);
    const ok = await api().patch(url).set(auth(ctx.retailer.token)).send({ availabilityStatus: 'LOW_STOCK', availableQuantity: 40 });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ availabilityStatus: 'LOW_STOCK', availableQuantity: '40.00' });
    expect((await api().patch(url).set(auth(ctx.distributor.token)).send({ availabilityStatus: 'IN_STOCK' })).status).toBe(403);
  });

  test('only the holding retailer can generate the QR code; generation is idempotent', async () => {
    expect((await api().post(`/api/batches/${ctx.batch.id}/qr`).set(auth(ctx.distributor.token))).status).toBe(403);
    const other = await registerUser('RETAILER');
    expect((await api().post(`/api/batches/${ctx.batch.id}/qr`).set(auth(other.token))).status).toBe(403);

    const res = await api().post(`/api/batches/${ctx.batch.id}/qr`).set(auth(ctx.retailer.token));
    expect(res.status).toBe(200);
    expect(res.body.data.traceUrl).toBe(`http://localhost:5173/trace/${ctx.batch.publicTraceId}`);
    expect(res.body.data.dataUrl).toMatch(/^data:image\/png;base64,/);
    expect(res.body.data.svg).toContain('<svg');

    const again = await api().post(`/api/batches/${ctx.batch.id}/qr`).set(auth(ctx.retailer.token));
    expect(again.status).toBe(200);
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM custody_events WHERE batch_id = $1 AND event_type = 'QR_GENERATED'", [ctx.batch.id]);
    expect(rows[0].n).toBe(1);
    expect((await api().get(`/api/batches/${ctx.batch.id}/qr`).set(auth(ctx.farmer.token))).status).toBe(200);
  });

  test('QR cannot be generated before the batch reaches a retailer', async () => {
    const batch = await createBatch(ctx.farmer);
    expect((await api().post(`/api/batches/${batch.id}/qr`).set(auth(ctx.retailer.token))).status).toBe(403);
  });

  test('public trace page works without login and exposes no sensitive data', async () => {
    const res = await api().get(`/api/public/trace/${ctx.batch.publicTraceId}`);
    expect(res.status).toBe(200);
    const { data } = res.body;
    expect(data.product).toMatchObject({ productName: ctx.batch.productName, originLocation: 'Bogura, Rajshahi', availabilityStatus: 'LOW_STOCK' });
    expect(data.timeline.map((e) => e.eventType)).toEqual([
      'BATCH_REGISTERED', 'TRANSFER_REQUESTED', 'TRANSFER_ACCEPTED', 'TRANSFER_REQUESTED', 'TRANSFER_ACCEPTED',
      'AVAILABILITY_UPDATED', 'QR_GENERATED',
    ]);
    expect(data.verification.result).toBe('PASS');
    const json = JSON.stringify(data);
    expect(json).not.toMatch(/@test\.example\.com/); // emails
    expect(json).not.toMatch(/\+8801700000000/); // phone numbers
    expect(json).not.toMatch(/password/i);
    for (const u of [ctx.farmer, ctx.distributor, ctx.retailer]) expect(json).not.toContain(u.user.id); // internal IDs
  });

  test('unknown or malformed trace codes return 404 / 422', async () => {
    expect((await api().get('/api/public/trace/AAAAAAAAAAAAAAAA')).status).toBe(404);
    expect((await api().get('/api/public/trace/bad!')).status).toBe(422);
  });
});

describe('Hash-chain integrity and tampering detection', () => {
  test('editing a historical event directly in the DB is detected', async () => {
    const { batch, farmer: f } = await batchAtRetailer();
    expect((await api().get(`/api/public/trace/${batch.publicTraceId}/verify`)).body.data.result).toBe('PASS');

    await tamper(
      `UPDATE custody_events SET event_data = jsonb_set(event_data, '{batch,originLocation}', '"Forged"')
        WHERE batch_id = $1 AND sequence_no = 1`,
      [batch.id],
    );
    const res = await api().get(`/api/public/trace/${batch.publicTraceId}/verify`);
    expect(res.body.data.result).toBe('FAIL');
    expect(res.body.data.issues.map((i) => i.code)).toContain('HASH_MISMATCH');

    // The failure is logged for administrators even though it came from a public check.
    const { rows } = await pool.query("SELECT result, source FROM integrity_checks WHERE batch_id = $1 ORDER BY id DESC LIMIT 1", [batch.id]);
    expect(rows[0]).toEqual({ result: 'FAIL', source: 'PUBLIC' });
    expect((await api().get(`/api/batches/${batch.id}/verify`).set(auth(f.token))).body.data.result).toBe('FAIL');
  });

  test('deleting an event or forging the current custodian is detected', async () => {
    const { batch } = await batchAtRetailer();
    await tamper('DELETE FROM custody_events WHERE batch_id = $1 AND sequence_no = 2', [batch.id]);
    let codes = (await api().get(`/api/public/trace/${batch.publicTraceId}/verify`)).body.data.issues.map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(['SEQUENCE_MISMATCH', 'BROKEN_LINK']));

    const other = await batchAtRetailer();
    await pool.query('UPDATE batches SET current_custodian_id = farmer_id WHERE id = $1', [other.batch.id]);
    codes = (await api().get(`/api/public/trace/${other.batch.publicTraceId}/verify`)).body.data.issues.map((i) => i.code);
    expect(codes).toContain('CUSTODIAN_MISMATCH');
  });

  test('the append-only trigger blocks UPDATE and DELETE of custody events', async () => {
    const batch = await createBatch(farmer);
    await expect(pool.query("UPDATE custody_events SET event_data = '{}' WHERE batch_id = $1", [batch.id])).rejects.toThrow(/append-only/);
    await expect(pool.query('DELETE FROM custody_events WHERE batch_id = $1', [batch.id])).rejects.toThrow(/append-only/);
  });

  test('admin can verify every batch and sees failures', async () => {
    const admin = await createAdmin();
    const res = await api().post('/api/admin/integrity/verify-all').set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.totalBatches).toBeGreaterThan(5);
    expect(res.body.data.failed).toBe(3); // the three batches tampered with above
    const checks = await api().get('/api/admin/integrity-checks?result=FAIL').set(auth(admin.token));
    expect(checks.body.data.items.length).toBeGreaterThanOrEqual(3);
  });
});
