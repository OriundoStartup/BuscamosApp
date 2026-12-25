import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RATE_LIMITS } from '@/lib/config/rules';
import { isWithinRateLimit } from '@/lib/api/rate-limit';
import { resetRateLimitStore } from '@/lib/utils/security';

const { limit } = vi.hoisted(() => ({ limit: vi.fn() }));

vi.mock('@upstash/redis', () => ({ Redis: class {} }));
vi.mock('@upstash/ratelimit', () => ({
  Ratelimit: class {
    static fixedWindow = () => ({});
    limit = limit;
  },
}));

const rule = RATE_LIMITS.createAlert;
const ip = '10.1.2.3';

async function exhaustMemoryLimit() {
  for (let i = 0; i < rule.max; i++) expect(await isWithinRateLimit(rule, ip)).toBe(true);
}

describe('isWithinRateLimit', () => {
  beforeEach(() => {
    resetRateLimitStore();
    limit.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://real.upstash.io');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token-real');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('cuenta en memoria si Upstash no está configurado', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('KV_REST_API_URL', '');
    await exhaustMemoryLimit();
    expect(await isWithinRateLimit(rule, ip)).toBe(false);
    expect(limit).not.toHaveBeenCalled();
  });

  it('aplica la respuesta de Upstash sin enviarle la IP', async () => {
    limit.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false });
    expect(await isWithinRateLimit(rule, ip)).toBe(true);
    expect(await isWithinRateLimit(rule, ip)).toBe(false);
    expect(limit.mock.calls[0][0]).toMatch(/^[0-9a-f]{64}$/);
  });

  it('sigue limitando en memoria si Upstash falla o no responde a tiempo', async () => {
    limit.mockRejectedValue(new Error('sin conexión'));
    await exhaustMemoryLimit();
    expect(await isWithinRateLimit(rule, ip)).toBe(false);
    limit.mockResolvedValue({ success: true, reason: 'timeout' });
    expect(await isWithinRateLimit(rule, ip)).toBe(false);
  });
});
