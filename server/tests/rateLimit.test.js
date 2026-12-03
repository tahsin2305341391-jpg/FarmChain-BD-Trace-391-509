
'use strict';

const request = require('supertest');
const app = require('../src/app');

describe('Rate limiting', () => {
  describe('Login limiter', () => {
    test('allows requests below the login limit', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'ratelimit@example.com',
          password: 'WrongPassword123',
        });

      expect(res.status).toBe(401);
    });
  });

  describe('Registration limiter', () => {
    test('allows requests below the registration limit', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: 'Rate Limit User',
          email: 'ratetest@example.com',
          password: 'Passw0rd!23',
          role: 'FARMER',
        });

      expect([201, 422, 409]).toContain(res.status);
    });
  });

  describe('Public API limiter', () => {
    test('allows public requests below the rate limit', async () => {
      const res = await request(app)
        .get('/api/public/stats');

      expect(res.status).toBe(200);
    });
  });
});
