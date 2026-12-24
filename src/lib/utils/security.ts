import crypto from 'crypto';

/**
 * Genera un token aleatorio criptográficamente seguro para gestión de alertas
 */
export function generateManageToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function getManageTokenSalt(): string {
  const salt = process.env.MANAGE_TOKEN_SALT;
  if (salt && salt.length >= 16) {
    return salt;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('MANAGE_TOKEN_SALT no está configurado o tiene menos de 16 caracteres en producción.');
  }
  // Solo permitido en desarrollo/tests locales explícitos
  return salt || 'local-dev-only-non-production-salt';
}

/**
 * Calcula el hash SHA-256 con salt para almacenar en la base de datos
 */
export function hashManageToken(token: string): string {
  const salt = getManageTokenSalt();
  return crypto.createHash('sha256').update(`${token}:${salt}`).digest('hex');
}

/**
 * Verifica si un token coincide con el hash almacenado (tiempo constante seguro ante longitudes distintas)
 */
export function verifyManageToken(token: string, storedHash: string): boolean {
  if (!token || !storedHash) return false;
  const computedHash = hashManageToken(token);
  const a = Buffer.from(computedHash, 'utf8');
  const b = Buffer.from(storedHash, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifica el límite de tamaño del cuerpo HTTP antes de parsear JSON.
 */
export function isRequestTooLarge(headers: Headers, maxBytes: number): boolean {
  const lengthHeader = headers.get('content-length');
  if (!lengthHeader) return false;
  const parsed = Number(lengthHeader);
  return Number.isFinite(parsed) && parsed > maxBytes;
}

/**
 * Extrae una IP razonable del request para rate limiting
 */
export function getClientIp(headers: Headers): string {
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}

// Rate Limiter en memoria (nota: en Vercel Serverless es por instancia; migrar a Upstash Redis en alta escala)
interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitRecord>();

/**
 * Limpia el estado del rate limiter (útil para tests unitarios)
 */
export function resetRateLimitStore(): void {
  rateLimitStore.clear();
}

/**
 * Verifica el límite de peticiones por clave/IP
 */
export function checkRateLimit(
  key: string,
  maxRequests = 10,
  windowSeconds = 60
): { success: boolean; remaining: number } {
  const now = Date.now();
  const record = rateLimitStore.get(key);

  if (rateLimitStore.size > 5000) {
    rateLimitStore.forEach((val, k) => {
      if (val.resetAt < now) rateLimitStore.delete(k);
    });
  }

  if (!record || record.resetAt < now) {
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + windowSeconds * 1000,
    });
    return { success: true, remaining: maxRequests - 1 };
  }

  if (record.count >= maxRequests) {
    return { success: false, remaining: 0 };
  }

  record.count += 1;
  return { success: true, remaining: maxRequests - record.count };
}
