import { Context, Next } from 'hono';

export interface RapidApiEnv {
  RAPIDAPI_PROXY_SECRET?: string;
  RAPIDAPI_KEY?: string;
  RAPIDAPI_ENABLED?: string;
  ENVIRONMENT?: string;
}

function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);

  if (aBytes.length !== bBytes.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

/**
 * Enforces RapidAPI gateway authentication when ENVIRONMENT=production and RAPIDAPI_ENABLED=true.
 * Fails closed if the expected secret is not configured.
 */
export async function rapidApiMiddleware(c: Context<{ Bindings: RapidApiEnv }>, next: Next) {
  const isProduction = c.env.ENVIRONMENT === 'production';
  const isRapidApiEnabled = c.env.RAPIDAPI_ENABLED === 'true';

  if (!isProduction || !isRapidApiEnabled) {
    return next();
  }

  const expectedSecret = c.env.RAPIDAPI_PROXY_SECRET || c.env.RAPIDAPI_KEY;
  if (!expectedSecret) {
    return c.json({ error: 'RapidAPI secret is not configured on server' }, 500);
  }

  const providedSecret = c.env.RAPIDAPI_PROXY_SECRET
    ? c.req.header('x-rapidapi-proxy-secret')
    : c.req.header('x-rapidapi-proxy-secret') || c.req.header('x-rapidapi-key');

  if (!providedSecret) {
    return c.json({ error: 'Missing RapidAPI authentication header' }, 401);
  }

  if (!timingSafeEqual(providedSecret, expectedSecret)) {
    return c.json({ error: 'Invalid RapidAPI authentication header' }, 403);
  }

  return next();
}
