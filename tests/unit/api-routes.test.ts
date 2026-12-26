import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { resetRateLimitStore } from '@/lib/utils/security';

describe('API route guards & privacy', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    resetRateLimitStore();
    process.env = {
      ...originalEnv,
      NODE_ENV: 'production',
      MANAGE_TOKEN_SALT: 'prod-salt-for-unit-tests-123456',
      TURNSTILE_SECRET_KEY: 'real-secret',
      NEXT_PUBLIC_SUPABASE_URL: 'https://placeholder.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'placeholder-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'placeholder-service-key',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
  });

  it('POST /api/alerts returns 400 on invalid Zod payload', async () => {
    const { POST } = await import('@/app/api/alerts/route');
    const req = new NextRequest('http://localhost/api/alerts', {
      method: 'POST',
      body: JSON.stringify({ fullName: 'A', consent: false }),
      headers: { 'content-type': 'application/json', 'x-real-ip': '10.0.0.1' },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('POST /api/alerts returns 403 when Turnstile rejects token', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: false }) })
    );
    const { POST } = await import('@/app/api/alerts/route');
    const req = new NextRequest('http://localhost/api/alerts', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'María Soto',
        age: 80,
        physicalDescription: 'Abrigo café, lentes ópticos y bastón.',
        lastSeenLocation: 'Plaza Ñuñoa',
        comuna: 'Ñuñoa',
        region: 'Región Metropolitana de Santiago',
        lastSeenDate: '2026-12-23T12:00',
        contactPhone: '+56 9 1234 5678',
        consent: true,
        turnstileToken: 'bad-token',
      }),
      headers: { 'content-type': 'application/json', 'x-real-ip': '10.0.0.2' },
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it('GET /api/alerts returns 503 instead of fake demo alerts when DB is unconfigured', async () => {
    const { GET } = await import('@/app/api/alerts/route');
    const req = new NextRequest('http://localhost/api/alerts');
    const res = await GET(req);
    const body = await res.json();
    expect(res.status).toBe(503);
    expect(body.alerts).toEqual([]);
  });

  it('GET /api/alerts/[id] rejects malformed UUID with 400', async () => {
    const { GET } = await import('@/app/api/alerts/[id]/route');
    const req = new NextRequest('http://localhost/api/alerts/not-a-uuid');
    const res = await GET(req, { params: Promise.resolve({ id: 'not-a-uuid' }) });
    expect(res.status).toBe(400);
  });

  it('POST /api/reports requires Turnstile token', async () => {
    const { POST } = await import('@/app/api/reports/route');
    const req = new NextRequest('http://localhost/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'missing_alert',
        targetId: '11111111-2222-3333-4444-555555555555',
        reason: 'Spam',
      }),
      headers: { 'content-type': 'application/json', 'x-real-ip': '10.0.0.3' },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('POST /api/cron/cleanup rejects missing or wrong bearer secret', async () => {
    process.env.CRON_SECRET = 'cron-secret-1234567890';
    const { POST } = await import('@/app/api/cron/cleanup/route');
    const req = new NextRequest('http://localhost/api/cron/cleanup', {
      method: 'POST',
      headers: { authorization: 'Bearer wrong-secret' },
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('GET /api/moderation returns 503 when Supabase is unconfigured', async () => {
    const { GET } = await import('@/app/api/moderation/route');
    const res = await GET();
    expect(res.status).toBe(503);
  });

  it('GET /api/matches returns 503 instead of hardcoded mock data when DB is unconfigured', async () => {
    const { GET } = await import('@/app/api/matches/route');
    const res = await GET(new NextRequest('http://localhost/api/matches'));
    const body = await res.json();
    expect(res.status).toBe(503);
    expect(body.matches).toEqual([]);
  });

  it('GET /api/alerts/[id]/contact returns 405 and POST requires Turnstile token', async () => {
    const { GET, POST } = await import('@/app/api/alerts/[id]/contact/route');
    const getRes = await GET();
    expect(getRes.status).toBe(405);

    const postReq = new NextRequest('http://localhost/api/alerts/11111111-2222-3333-4444-555555555555/contact', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'content-type': 'application/json', 'x-real-ip': '10.0.0.9' },
    });
    const postRes = await POST(postReq, {
      params: Promise.resolve({ id: '11111111-2222-3333-4444-555555555555' }),
    });
    expect(postRes.status).toBe(400);
  });
});
