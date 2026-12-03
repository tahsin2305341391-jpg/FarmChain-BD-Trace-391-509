'use strict';

const crypto = require('crypto');
const { api, registerUser, auth, createProduct } = require('./helpers');

const uniqueEmail = () => `security-${crypto.randomUUID()}@test.example.com`;

describe('API Security Tests', () => {

  describe('UUID validation', () => {

    test('rejects malformed product UUID', async () => {
      const farmer = await registerUser('FARMER', {
        email: uniqueEmail(),
      });

      const res = await api()
        .get('/api/products/not-a-valid-uuid')
        .set(auth(farmer.token));

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('rejects SQL injection in UUID parameter', async () => {
      const farmer = await registerUser('FARMER', {
        email: uniqueEmail(),
      });

      const res = await api()
        .get("/api/products/' OR '1'='1")
        .set(auth(farmer.token));

      expect(res.status).toBe(400);
    });
  });

  describe('SQL injection protection', () => {

    test('does not authenticate using SQL injection in email', async () => {
      const res = await api()
        .post('/api/auth/login')
        .send({
          email: "' OR '1'='1' --",
          password: 'anything123',
        });

      expect([401, 422]).toContain(res.status);
      expect(res.body.success).toBe(false);
    });

    test('rejects SQL injection in registration email', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({
          fullName: 'Injection Test',
          email: `security-${crypto.randomUUID()}' OR '1'='1`,
          password: 'Passw0rd!23',
          role: 'FARMER',
        });

      expect(res.status).toBe(422);
    });
  });

  describe('Cross-user access protection', () => {

    test('prevents one farmer from modifying another farmer product', async () => {
      const farmer1 = await registerUser('FARMER', {
        email: uniqueEmail(),
      });

      const farmer2 = await registerUser('FARMER', {
        email: uniqueEmail(),
      });

      const product = await createProduct(farmer1);

      const res = await api()
        .put(`/api/products/${product.id}`)
        .set(auth(farmer2.token))
        .send({
          name: 'Unauthorized Product Change',
          category: 'Grain',
          variety: 'BRRI-28',
        });

      expect([403, 404]).toContain(res.status);
    });
  });
});