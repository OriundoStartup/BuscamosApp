import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/cron/cleanup/route';

const SUPABASE = 'https://abc.supabase.co';
const SECRET = 'secreto-de-pruebas-123456';
const photo = (name: string) => ({ photo_url: `${SUPABASE}/storage/v1/object/public/alert-photos/${name}` });
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const run = () =>
  POST(
    new NextRequest('http://localhost/api/cron/cleanup', {
      method: 'POST',
      headers: { authorization: `Bearer ${SECRET}` },
    })
  );

/** Simula Supabase y registra qué fotos se borran y si se llega a anonimizar. */
function stubSupabase(options: {
  found?: { photo_url: string }[];
  removeStatus?: number;
  selectStatus?: number;
}) {
  const seen = { removed: [] as string[], anonymized: false, foundQuery: '' };
  vi.stubGlobal('fetch', async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.pathname.startsWith('/storage/')) {
      if (options.removeStatus) return json({ message: 'fallo' }, options.removeStatus);
      seen.removed.push(...JSON.parse(String(init?.body)).prefixes);
      return json([]);
    }
    if (url.pathname.includes('/rpc/')) {
      seen.anonymized = true;
      return json({});
    }
    if (options.selectStatus) return json({ message: 'fallo' }, options.selectStatus);
    if (!url.pathname.endsWith('/found_reports')) return json([]);
    seen.foundQuery = url.searchParams.get('or') ?? '';
    const offset = Number(url.searchParams.get('offset'));
    const limit = Number(url.searchParams.get('limit'));
    return json((options.found ?? []).slice(offset, offset + limit));
  });
  return seen;
}

describe('POST /api/cron/cleanup', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', SUPABASE);
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'clave-servidor');
    vi.stubEnv('CRON_SECRET', SECRET);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('borra también las fotos de reportes pendientes vencidos', async () => {
    const seen = stubSupabase({ found: [photo('a.jpg')] });
    expect((await run()).status).toBe(200);
    expect(seen.foundQuery).toMatch(/status\.eq\.resolved,and\(status\.eq\.pending,expires_at\.lte\."[^"]+"\)/);
    expect(seen.removed).toEqual(['a.jpg']);
    expect(seen.anonymized).toBe(true);
  });

  it('borra todas las fotos aunque haya más de una página', async () => {
    const found = Array.from({ length: 1201 }, (_, i) => photo(`${i}.jpg`));
    const seen = stubSupabase({ found });
    expect(await (await run()).json()).toMatchObject({ deletedPhotos: 1201 });
    expect(new Set(seen.removed).size).toBe(1201);
  });

  it.each([
    ['falla el borrado', { found: [photo('a.jpg')], removeStatus: 500 }],
    ['falla la consulta', { selectStatus: 400 }],
  ])('no anonimiza si %s, para poder reintentar', async (_name, options) => {
    const seen = stubSupabase(options);
    expect((await run()).status).toBe(500);
    expect(seen.anonymized).toBe(false);
  });
});
