'use strict';

const {
  api, pool, resetDb, registerUser, createAdmin, auth, createProduct, createBatch, requestTransfer,
} = require('./helpers');

let admin;
beforeAll(async () => {
  await resetDb();
  admin = await createAdmin();
});
afterAll(() => pool.end());

describe('Administrator user management', () => {
  test('lists and filters users', async () => {
    await registerUser('FARMER');
    await registerUser('RETAILER');
    const all = await api().get('/api/admin/users').set(auth(admin.token));
    expect(all.status).toBe(200);
    expect(all.body.data.pagination.total).toBe(3);
    const farmers = await api().get('/api/admin/users?role=FARMER').set(auth(admin.token));
    expect(farmers.body.data.items.every((u) => u.role === 'FARMER')).toBe(true);
    expect(JSON.stringify(all.body)).not.toMatch(/password_hash|passwordHash/);
  });

  test('activates / suspends accounts but not their own', async () => {
    const u = await registerUser('DISTRIBUTOR');
    const res = await api().patch(`/api/admin/users/${u.user.id}/status`).set(auth(admin.token)).send({ status: 'SUSPENDED' });
    expect(res.body.data.status).toBe('SUSPENDED');
    const back = await api().patch(`/api/admin/users/${u.user.id}/status`).set(auth(admin.token)).send({ status: 'ACTIVE' });
    expect(back.body.data.status).toBe('ACTIVE');
    expect((await api().patch(`/api/admin/users/${admin.user.id}/status`).set(auth(admin.token)).send({ status: 'SUSPENDED' })).status).toBe(400);
    expect((await api().patch(`/api/admin/users/${u.user.id}/status`).set(auth(admin.token)).send({ status: 'DELETED' })).status).toBe(422);
  });

  test('changes roles only for users without custody history', async () => {
    const fresh = await registerUser('RETAILER');
    const res = await api().patch(`/api/admin/users/${fresh.user.id}/role`).set(auth(admin.token)).send({ role: 'DISTRIBUTOR' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('DISTRIBUTOR');

    const farmer = await registerUser('FARMER');
    await createBatch(farmer);
    const blocked = await api().patch(`/api/admin/users/${farmer.user.id}/role`).set(auth(admin.token)).send({ role: 'RETAILER' });
    expect(blocked.status).toBe(409);
  });

  test('suspended recipients cannot receive transfers', async () => {
    const farmer = await registerUser('FARMER');
    const dist = await registerUser('DISTRIBUTOR');
    await api().patch(`/api/admin/users/${dist.user.id}/status`).set(auth(admin.token)).send({ status: 'SUSPENDED' });
    const batch = await createBatch(farmer);
    expect((await requestTransfer(farmer, batch.id, dist.user.id)).status).toBe(422);
  });
});

describe('Administrator monitoring', () => {
  test('can view all batches, transfers, products and custody history', async () => {
    const farmer = await registerUser('FARMER');
    const dist = await registerUser('DISTRIBUTOR');
    const product = await createProduct(farmer);
    const batch = await createBatch(farmer, { productId: product.id });
    await requestTransfer(farmer, batch.id, dist.user.id);

    expect((await api().get('/api/batches').set(auth(admin.token))).body.data.pagination.total).toBeGreaterThanOrEqual(2);
    expect((await api().get(`/api/batches/${batch.id}`).set(auth(admin.token))).status).toBe(200);
    expect((await api().get(`/api/batches/${batch.id}/events`).set(auth(admin.token))).body.data).toHaveLength(2);
    expect((await api().get('/api/transfers?status=PENDING').set(auth(admin.token))).body.data.items.length).toBeGreaterThanOrEqual(1);
    const products = await api().get('/api/products').set(auth(admin.token));
    expect(products.body.data.items.some((p) => p.id === product.id)).toBe(true);

    const deact = await api().patch(`/api/products/${product.id}/status`).set(auth(admin.token)).send({ isActive: false });
    expect(deact.body.data.isActive).toBe(false);
  });

  test('records system activity in audit logs', async () => {
    const res = await api().get('/api/admin/audit-logs').set(auth(admin.token));
    expect(res.status).toBe(200);
    const actions = res.body.data.items.map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['USER_REGISTERED', 'BATCH_REGISTERED', 'TRANSFER_REQUESTED', 'USER_STATUS_CHANGED']));
    const filtered = await api().get('/api/admin/audit-logs?action=BATCH_REGISTERED').set(auth(admin.token));
    expect(filtered.body.data.items.every((l) => l.action === 'BATCH_REGISTERED')).toBe(true);
  });

  test('dashboard returns role-specific statistics', async () => {
    const res = await api().get('/api/dashboard').set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.stats.total_batches).toBeGreaterThanOrEqual(2);
    const farmer = await registerUser('FARMER');
    const fd = await api().get('/api/dashboard').set(auth(farmer.token));
    expect(fd.body.data.role).toBe('FARMER');
    expect(fd.body.data.stats.total_batches).toBe(0);
  });

  test('landing-page stats are public and contain only counts', async () => {
    const res = await api().get('/api/public/stats');
    expect(res.status).toBe(200);
    expect(Object.values(res.body.data).every((v) => typeof v === 'number')).toBe(true);
  });
});
