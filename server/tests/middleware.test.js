
'use strict';

const { api, registerUser, auth } = require('./helpers');

describe('Middleware and error handling', () => {
  describe('404 Not Found', () => {
    test('returns 404 for an unknown API route', async () => {
      const res = await api().get('/api/this-route-does-not-exist');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Route not found');
    });
  });

  describe('JSON body parsing', () => {
    test('rejects malformed JSON with 400', async () => {
      const res = await api()
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email":');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Malformed JSON request body.');
    });

    test('rejects a request body larger than 100kb with 413', async () => {
      const res = await api()
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ data: 'x'.repeat(110 * 1024) }));

      expect(res.status).toBe(413);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Request body is too large.');
    });
  });

  describe('Authentication', () => {
    test('rejects requests without authentication', async () => {
      const res = await api().get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('rejects malformed authentication tokens', async () => {
      const res = await api()
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token');

      expect(res.status).toBe(401);
    });
  });

  describe('Validation', () => {
    test('returns 422 with field errors for invalid registration', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({
          fullName: 'A',
          email: 'invalid-email',
          password: '123',
          role: 'FARMER',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();
      expect(Object.keys(res.body.errors)).toEqual(
        expect.arrayContaining(['fullName', 'email', 'password'])
      );
    });

    test('rejects an invalid product identifier', async () => {
      const farmer = await registerUser('FARMER');

      const res = await api()
        .get('/api/batches/not-a-valid-uuid')
        .set(auth(farmer.token));

      expect([400, 404, 422]).toContain(res.status);
    });
  });

  describe('Security headers', () => {
    test('does not expose the Express powered-by header', async () => {
      const res = await api().get('/');

      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    test('includes Helmet security headers', async () => {
      const res = await api().get('/');

      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });
  });

  describe('API response format', () => {
    test('returns JSON for the API root', async () => {
      const res = await api().get('/');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body.success).toBe(true);
    });
  });
});
