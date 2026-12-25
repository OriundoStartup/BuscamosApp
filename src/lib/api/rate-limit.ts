import crypto from 'crypto';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { isMissingOrExample } from '@/lib/config/placeholders.mjs';
import type { RateLimitRule } from '@/lib/config/rules';
import { errorMessage } from '@/lib/utils/errors';
import { checkRateLimit } from '@/lib/utils/security';

const UPSTASH_TIMEOUT_MS = 2000;

const limiters = new Map<string, Ratelimit>();

/** Los nombres KV_* son los que crea la integración de Upstash en Vercel. */
function getUpstashCredentials(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token || isMissingOrExample(url) || isMissingOrExample(token)) return null;
  return { url, token };
}

function getLimiter(rule: RateLimitRule, credentials: { url: string; token: string }): Ratelimit {
  let limiter = limiters.get(rule.prefix);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: new Redis({ ...credentials, enableTelemetry: false, retry: { retries: 1 } }),
      limiter: Ratelimit.fixedWindow(rule.max, `${rule.windowSeconds} s`),
      prefix: `ratelimit:${rule.prefix}`,
      timeout: UPSTASH_TIMEOUT_MS,
    });
    limiters.set(rule.prefix, limiter);
  }
  return limiter;
}

/**
 * Indica si la IP puede continuar según la regla. Con Upstash configurado el conteo se comparte entre
 * todas las instancias serverless; sin él, o si no responde, se cuenta en memoria por instancia.
 */
export async function isWithinRateLimit(rule: RateLimitRule, ip: string): Promise<boolean> {
  const credentials = getUpstashCredentials();

  if (credentials) {
    try {
      // La IP es un dato personal: a Upstash solo llega un HMAC
      const id = crypto.createHmac('sha256', credentials.token).update(ip).digest('hex');
      const result = await getLimiter(rule, credentials).limit(id);
      // Al agotar el tiempo la librería deja pasar; en ese caso decide el conteo en memoria
      if (result.reason !== 'timeout') return result.success;
      console.error('Upstash no respondió a tiempo; se usa el límite en memoria.');
    } catch (err) {
      console.error('Error consultando Upstash; se usa el límite en memoria:', errorMessage(err));
    }
  }

  return checkRateLimit(`${rule.prefix}_${ip}`, rule.max, rule.windowSeconds).success;
}
