import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as listAlerts } from '@/app/api/alerts/route';
import { GET as getAlert } from '@/app/api/alerts/[id]/route';
import { GET as health } from '@/app/api/health/route';
import { GET as listMatches } from '@/app/api/matches/route';
import { RATE_LIMITS } from '@/lib/config/rules';
import { resetRateLimitStore } from '@/lib/utils/security';

const request = (ip: string) => new NextRequest('http://localhost/api', { headers: { 'x-real-ip': ip } });

describe('límite de las consultas públicas', () => {
  beforeEach(resetRateLimitStore);

  it.each([
    ['GET /api/alerts', listAlerts],
    ['GET /api/alerts/[id]', (req: NextRequest) => getAlert(req, { params: Promise.resolve({ id: 'x' }) })],
    ['GET /api/matches', listMatches],
    ['GET /api/health', health],
  ])('%s responde 429 al superarlo, sin afectar a otras IP', async (_name, get) => {
    for (let i = 0; i < RATE_LIMITS.publicRead.max; i++) {
      expect((await get(request('10.0.0.1'))).status).not.toBe(429);
    }
    expect((await get(request('10.0.0.1'))).status).toBe(429);
    expect((await get(request('10.0.0.2'))).status).not.toBe(429);
  });
});
