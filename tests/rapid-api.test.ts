import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { RapidApiEnv, rapidApiMiddleware } from '@presentation/middleware/rapid-api';

function createTestApp() {
  const app = new Hono<{ Bindings: RapidApiEnv }>();
  app.get('/convert', rapidApiMiddleware, (c) => c.json({ ok: true }));
  return app;
}

describe('rapidApiMiddleware', () => {
  it('skips auth when not in production or when RAPIDAPI_ENABLED is false', async () => {
    const app = createTestApp();

    const devRes = await app.request('/convert', {}, { ENVIRONMENT: 'development', RAPIDAPI_ENABLED: 'true' });
    expect(devRes.status).toBe(200);

    const disabledRes = await app.request(
      '/convert',
      {},
      { ENVIRONMENT: 'production', RAPIDAPI_ENABLED: 'false' }
    );
    expect(disabledRes.status).toBe(200);
  });

  it('fails closed with 500 if enabled in production without a configured secret', async () => {
    const app = createTestApp();
    const res = await app.request('/convert', {}, { ENVIRONMENT: 'production', RAPIDAPI_ENABLED: 'true' });
    expect(res.status).toBe(500);
  });

  it('returns 401 when header is missing and 403 when secret is wrong', async () => {
    const app = createTestApp();
    const env = {
      ENVIRONMENT: 'production',
      RAPIDAPI_ENABLED: 'true',
      RAPIDAPI_PROXY_SECRET: 'super-secret',
    };

    const missingRes = await app.request('/convert', {}, env);
    expect(missingRes.status).toBe(401);

    const invalidRes = await app.request(
      '/convert',
      { headers: { 'x-rapidapi-proxy-secret': 'wrong-secret' } },
      env
    );
    expect(invalidRes.status).toBe(403);
  });

  it('allows request when x-rapidapi-proxy-secret matches', async () => {
    const app = createTestApp();
    const res = await app.request(
      '/convert',
      { headers: { 'X-RapidAPI-Proxy-Secret': 'super-secret' } },
      {
        ENVIRONMENT: 'production',
        RAPIDAPI_ENABLED: 'true',
        RAPIDAPI_PROXY_SECRET: 'super-secret',
      }
    );
    expect(res.status).toBe(200);
  });
});
