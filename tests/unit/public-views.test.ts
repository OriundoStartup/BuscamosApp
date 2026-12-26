import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as listAlerts } from '@/app/api/alerts/route';
import { GET as listMatches } from '@/app/api/matches/route';

// Las vistas sanitizadas solo conceden SELECT a service_role: con la clave pública responderían 500.
describe('Rutas que leen las vistas sanitizadas', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ['GET /api/alerts', () => listAlerts(new NextRequest('http://localhost/api/alerts'))],
    ['GET /api/matches', () => listMatches(new NextRequest('http://localhost/api/matches'))],
  ])('%s usa la clave del servidor', async (_name, call) => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'clave-publica');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'clave-servidor');
    const keys: (string | null)[] = [];
    vi.stubGlobal('fetch', async (_url: unknown, init?: RequestInit) => {
      keys.push(new Headers(init?.headers).get('apikey'));
      return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
    });

    const res = await call();

    expect(res.status).toBe(200);
    expect(new Set(keys)).toEqual(new Set(['clave-servidor']));
  });
});
