'use strict';

const {
  api, pool, PASSWORD, resetDb, registerUser, createAdmin, auth,
} = require('./helpers');

beforeAll(resetDb);
afterAll(() => pool.end());

describe('Registration', () => {
  test('registers a farmer and returns a JWT without exposing the password hash', async () => {
    const res = await api().post('/api/auth/register').send({
      fullName: 'Rahim Uddin', email: 'Rahim@Example.com', password: PASSWORD, role: 'FARMER', location: 'Bogura',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ email: 'rahim@example.com', role: 'FARMER', status: 'ACTIVE' });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  test('stores the password as a bcrypt hash, never in plain text', async () => {
    const { rows } = await pool.query("SELECT password_hash FROM users WHERE email = 'rahim@example.com'");
    expect(rows[0].password_hash).not.toBe(PASSWORD);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$\d{2}\$/);
  });

  test('rejects a duplicate email (case-insensitive)', async () => {
    const res = await api().post('/api/auth/register').send({
      fullName: 'Someone', email: 'RAHIM@example.com', password: PASSWORD, role: 'RETAILER',
    });
    expect(res.status).toBe(409);
  });

  test('rejects weak passwords and invalid input with field errors', async () => {
    const res = await api().post('/api/auth/register').send({ fullName: 'A', email: 'bad', password: 'short', role: 'FARMER' });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(['fullName', 'email', 'password']));
  });

  test('does not allow self-registration as ADMIN', async () => {
    const res = await api().post('/api/auth/register').send({
      fullName: 'Evil Admin', email: 'evil@example.com', password: PASSWORD, role: 'ADMIN',
    });
    expect(res.status).toBe(422);
    expect(res.body.errors.role).toBeDefined();
  });

  test('ignores unexpected fields such as "status" (mass-assignment protection)', async () => {
    const res = await api().post('/api/auth/register').send({
      fullName: 'Sneaky', email: 'sneaky@example.com', password: PASSWORD, role: 'RETAILER', status: 'SUSPENDED', id: 'x',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.status).toBe('ACTIVE');
  });
});

describe('Login & JWT authentication', () => {
  test('logs in with correct credentials', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'rahim@example.com', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.token.split('.')).toHaveLength(3);
  });

  test('rejects a wrong password with a generic message', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'rahim@example.com', password: 'Wrong123456' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password.');
  });

  test('rejects an unknown email with the same generic message', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'nobody@example.com', password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password.');
  });

  test('GET /auth/me works with a valid token', async () => {
    const { token, user } = await registerUser('DISTRIBUTOR');
    const res = await api().get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(user.id);
  });

  test('protected endpoints reject missing, malformed and forged tokens', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', 'Bearer not-a-jwt')).status).toBe(401);
    const forged = require('jsonwebtoken').sign({ sub: 'x', role: 'ADMIN' }, 'a-different-secret-that-is-long-enough-123');
    expect((await api().get('/api/auth/me').set(auth(forged))).status).toBe(401);
  });

  test('suspended accounts can no longer log in or use existing tokens', async () => {
    const admin = await createAdmin();
    const victim = await registerUser('RETAILER');
    const res = await api().patch(`/api/admin/users/${victim.user.id}/status`).set(auth(admin.token)).send({ status: 'SUSPENDED' });
    expect(res.status).toBe(200);
    expect((await api().get('/api/auth/me').set(auth(victim.token))).status).toBe(401);
    const login = await api().post('/api/auth/login').send({ email: victim.email, password: PASSWORD });
    expect(login.status).toBe(403);
  });
});

describe('Profile management', () => {
  test('updates own profile and changes password', async () => {
    const u = await registerUser('FARMER');
    const upd = await api().put('/api/profile').set(auth(u.token)).send({ fullName: 'Updated Name', organizationName: 'New Org', phone: '01711111111', location: 'Rajshahi' });
    expect(upd.status).toBe(200);
    expect(upd.body.data).toMatchObject({ fullName: 'Updated Name', organizationName: 'New Org', location: 'Rajshahi' });

    const bad = await api().put('/api/profile/password').set(auth(u.token)).send({ currentPassword: 'Wrong1234', newPassword: 'NewPassw0rd' });
    expect(bad.status).toBe(400);
    const good = await api().put('/api/profile/password').set(auth(u.token)).send({ currentPassword: PASSWORD, newPassword: 'NewPassw0rd' });
    expect(good.status).toBe(200);
    const login = await api().post('/api/auth/login').send({ email: u.email, password: 'NewPassw0rd' });
    expect(login.status).toBe(200);
  });
});
