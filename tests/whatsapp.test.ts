import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../server';
import { registerRoutes } from '../server/routes/index';
import { registerWhatsAppRoutes } from '../server/routes/whatsapp';
import { generateTokens } from '../server/auth';

// Setup basic app and routes
const app = createApp();
registerRoutes(app);
registerWhatsAppRoutes(app, { on: vi.fn() } as any); // mock http server for ws

describe('WhatsApp Routes', () => {
  let authToken: string;

  beforeEach(async () => {
    // Generate valid mock token to bypass Auth middleware
    const tokens = generateTokens({ id: 'test-user', name: 'Test', role: 'admin', tenantId: 'tenant-1' });
    authToken = tokens.token;
  });

  describe('GET /api/whatsapp/connections', () => {
    it('returns 401 without token', async () => {
      const res = await request(app).get('/api/whatsapp/connections');
      expect(res.status).toBe(401);
    });

    it('returns status with valid token', async () => {
      const res = await request(app)
        .get('/api/whatsapp/connections')
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
    });
  });

  describe('POST /api/whatsapp/messages', () => {
    it('returns 401 without token', async () => {
      const res = await request(app)
        .post('/api/whatsapp/messages')
        .send({ connectionId: 'conn-1', to: '5511999999999', text: 'Test' });
      expect(res.status).toBe(401);
    });

    it('validates message payload', async () => {
      const res = await request(app)
        .post('/api/whatsapp/messages')
        .set('Authorization', `Bearer ${authToken}`)
        .send({}); // Missing connectionId, to, text
      expect([400, 404]).toContain(res.status);
    });

    // We can't easily test a successful send without mocking the Whatsapp bridge
    // But we expect a 404 connection not found or similar error instead of 200 in the test
    it('returns 404 for invalid connection', async () => {
      const res = await request(app)
        .post('/api/whatsapp/messages')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ connectionId: 'invalid-conn', to: '5511999999999', text: 'Test message' });
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/whatsapp/webhook', () => {
    it('handles webhook payload without crashing', async () => {
      const res = await request(app)
        .post('/api/whatsapp/webhook')
        .send({ event: 'message', data: {} });
      // The webhook route might return 200 or 400 depending on payload
      expect([200, 400, 401, 403]).toContain(res.status);
    });
  });
});
