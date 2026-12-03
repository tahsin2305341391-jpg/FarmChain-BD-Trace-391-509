'use strict';

// This suite runs with administrator approval required for new accounts.
process.env.REQUIRE_ADMIN_APPROVAL = 'true';

const { spawnSync } = require('child_process');
const path = require('path');
const {
  api, pool, PASSWORD, resetDb, createAdmin, auth, tamper,
} = require('./helpers');

beforeAll(resetDb);
afterAll(() => pool.end());

describe('Account approval workflow (REQUIRE_ADMIN_APPROVAL=true)', () => {
  test('new account is PENDING, gets no token and cannot log in until approved', async () => {
    const admin = await createAdmin();
    const reg = await api().post('/api/auth/register').send({
      fullName: 'Pending Farmer', email: 'pending@example.com', password: PASSWORD, role: 'FARMER',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.token).toBeNull();
    expect(reg.body.data.user.status).toBe('PENDING');
    expect(reg.body.message).toMatch(/awaiting administrator approval/i);

    const blocked = await api().post('/api/auth/login').send({ email: 'pending@example.com', password: PASSWORD });
    expect(blocked.status).toBe(403);

    const pendingList = await api().get('/api/admin/users?status=PENDING').set(auth(admin.token));
    expect(pendingList.body.data.items.map((u) => u.email)).toContain('pending@example.com');

    await api().patch(`/api/admin/users/${reg.body.data.user.id}/status`).set(auth(admin.token)).send({ status: 'ACTIVE' });
    const ok = await api().post('/api/auth/login').send({ email: 'pending@example.com', password: PASSWORD });
    expect(ok.status).toBe(200);
  });
});

describe('Audit fixes', () => {
  test('unknown API routes return 404 for anonymous and authenticated callers', async () => {
    expect((await api().get('/api/does-not-exist')).status).toBe(404);
    const admin = await createAdmin();
    expect((await api().get('/api/does-not-exist').set(auth(admin.token))).status).toBe(404);
    // Protected routes still require authentication.
    expect((await api().get('/api/batches')).status).toBe(401);
  });

  test('repeated public views of a tampered batch store only one FAIL record per window', async () => {
    const batch = await batchAtRetailerWithApproval();
    await tamper(
      `UPDATE custody_events SET event_data = jsonb_set(event_data, '{batch,originFarm}', '"Forged"')
        WHERE batch_id = $1 AND sequence_no = 1`,
      [batch.id],
    );
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const r = await api().get(`/api/public/trace/${batch.publicTraceId}/verify`);
      expect(r.body.data.result).toBe('FAIL');
    }
    const { rows } = await pool.query(
      "SELECT count(*)::int AS n FROM integrity_checks WHERE batch_id = $1 AND source = 'PUBLIC'",
      [batch.id],
    );
    expect(rows[0].n).toBe(1);
  });

  test('the API refuses to start in production without CLIENT_URL', () => {
    const env = {
      ...process.env, NODE_ENV: 'production', CLIENT_URL: '', DATABASE_URL: 'postgresql://x@localhost/x', JWT_SECRET: 'x'.repeat(40),
    };
    const result = spawnSync(process.execPath, ['-e', "require('./src/config/env')"], {
      cwd: path.resolve(__dirname, '..'), env, encoding: 'utf8',
    });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/CLIENT_URL must be set in production/);
  });
});

/** Registers an account (PENDING in this suite), activates it as an admin would, and logs in. */
let counter = 0;
async function registerUserActive(role) {
  counter += 1;
  const email = `dedup-${role.toLowerCase()}-${counter}@example.com`;
  const reg = await api().post('/api/auth/register').send({ fullName: `Dedup ${role}`, email, password: PASSWORD, role });
  if (reg.status !== 201) throw new Error(JSON.stringify(reg.body));
  await pool.query("UPDATE users SET status = 'ACTIVE' WHERE email = $1", [email]);
  const login = await api().post('/api/auth/login').send({ email, password: PASSWORD });
  return { user: login.body.data.user, token: login.body.data.token };
}

/** Moves a fresh batch Farmer -> Distributor -> Retailer and returns it. */
async function batchAtRetailerWithApproval() {
  const farmer = await registerUserActive('FARMER');
  const distributor = await registerUserActive('DISTRIBUTOR');
  const retailer = await registerUserActive('RETAILER');
  const product = await api().post('/api/products').set(auth(farmer.token)).send({ name: 'Dedup Rice', category: 'Grain' });
  const b = await api().post('/api/batches').set(auth(farmer.token)).send({
    productId: product.body.data.id, quantity: 10, unit: 'KG', harvestDate: '2026-01-01', originFarm: 'Farm A', originLocation: 'Loc A',
  });
  const batch = b.body.data;
  const t1 = await api().post('/api/transfers').set(auth(farmer.token)).send({ batchId: batch.id, toUserId: distributor.user.id });
  await api().post(`/api/transfers/${t1.body.data.id}/accept`).set(auth(distributor.token)).send({});
  const t2 = await api().post('/api/transfers').set(auth(distributor.token)).send({ batchId: batch.id, toUserId: retailer.user.id });
  await api().post(`/api/transfers/${t2.body.data.id}/accept`).set(auth(retailer.token)).send({});
  return batch;
}
