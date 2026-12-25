import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { resetRateLimitStore } from '@/lib/utils/security';

const now = new Date();
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const candidates = [
  { id: 'lejana', age: 90, comuna: 'Ñuñoa', last_seen_date: daysAgo(30) },
  { id: 'cercana', age: 81, comuna: 'Ñuñoa', last_seen_date: daysAgo(1) },
  { id: 'antigua', age: 81, comuna: 'Ñuñoa', last_seen_date: daysAgo(70) },
];

vi.mock('@/lib/supabase/admin', () => {
  const query = (result: unknown) => {
    const q: Record<string, unknown> = {};
    for (const method of ['select', 'eq', 'order', 'insert']) q[method] = () => q;
    q.limit = async () => result;
    q.single = async () => result;
    return q;
  };
  return {
    isAllowedPhotoUrl: () => false,
    uploadImageToStorage: vi.fn(),
    getAdminClient: () => ({
      from: (table: string) =>
        query(
          table === 'found_reports'
            ? { data: { id: 'r1', created_at: now.toISOString() }, error: null }
            : { data: candidates, error: null }
        ),
    }),
  };
});

describe('POST /api/found', () => {
  beforeEach(() => {
    resetRateLimitStore();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abcdefghijklmnopqrst.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'clave');
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'secreto-real');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) }));
    return () => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    };
  });

  const post = async (extra = {}) => {
    const { POST } = await import('@/app/api/found/route');
    return POST(
      new NextRequest('http://localhost/api/found', {
        method: 'POST',
        body: JSON.stringify({
          reporterPhone: '9 8765 4321',
          estimatedAge: 80,
          foundLocation: 'Plaza Ñuñoa',
          comuna: 'Ñuñoa',
          description: 'Tranquilo/Lúcido',
          turnstileToken: 'token',
          ...extra,
        }),
      })
    );
  };

  it('sugiere las alertas compatibles de mayor a menor puntaje', async () => {
    const res = await post();
    const body = await res.json();
    expect(res.status).toBe(201);
    expect(body.potentialMatches.map((m: { id: string }) => m.id)).toEqual(['cercana', 'lejana']);
  });

  it('rechaza URLs de foto externas', async () => {
    expect((await post({ photoUrl: 'https://evil.example/pixel.jpg' })).status).toBe(400);
  });

  it('rechaza un reporte sin comuna o sin estado', async () => {
    expect((await post({ comuna: '' })).status).toBe(400);
    expect((await post({ description: '' })).status).toBe(400);
  });

  it('responde 429 al superar el límite por IP', async () => {
    for (let i = 0; i < 10; i++) await post({ comuna: '' });
    expect((await post()).status).toBe(429);
  });
});
