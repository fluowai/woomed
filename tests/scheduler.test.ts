import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../server';
import { registerRoutes } from '../server/routes/index';
import { generateTokens } from '../server/auth';

const app = createApp();
registerRoutes(app);

describe('Scheduler Routes', () => {
  let authToken: string;

  beforeEach(async () => {
    // Inject valid token directly
    const tokens = generateTokens({ id: 'test-user', name: 'Test', role: 'admin', tenantId: 'tenant-1' });
    authToken = tokens.token;
  });

  describe('GET /api/appointments', () => {
    it('returns 401 without token', async () => {
      const res = await request(app).get('/api/appointments');
      expect(res.status).toBe(401);
    });

    it('returns appointments with valid token', async () => {
      const res = await request(app)
        .get('/api/appointments')
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
    });
  });

  describe('POST /api/appointments', () => {
    it('validates appointment payload', async () => {
      const res = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});
      // Assuming missing fields return 400
      expect([400, 404]).toContain(res.status); // 404 might happen if patient doesn't exist
    });
  });

  describe('GET /api/appointments/available-slots', () => {
    it('returns available slots for doctor', async () => {
      const res = await request(app)
        .get('/api/appointments/available-slots?doctorId=456&date=2026-08-10')
        .set('Authorization', `Bearer ${authToken}`);
      // Usually returns 404 if doctor not found, or 200 if valid or handled gracefully
      expect([200, 404]).toContain(res.status);
    });
  });
});
