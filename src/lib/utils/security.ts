import crypto from 'crypto';

/**
 * Genera un token aleatorio criptográficamente seguro para gestión de alertas
 */
export function generateManageToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

/**
 * Calcula el hash SHA-256 con salt opcional para almacenar en la base de datos
 */
export function hashManageToken(token: string): string {
  const salt = process.env.MANAGE_TOKEN_SALT || 'salt-default-busqueda-chile-2026';
  return crypto.createHash('sha256').update(`${token}:${salt}`).digest('hex');
}

/**
 * Verifica si un token coincide con el hash almacenado
 */
export function verifyManageToken(token: string, storedHash: string): boolean {
  const computedHash = hashManageToken(token);
  return crypto.timingSafeEqual(Buffer.from(computedHash), Buffer.from(storedHash));
}

// Rate Limiter simple en memoria para Route Handlers
interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitRecord>();

/**
 * Verifica el límite de peticiones por IP
 * @param ip Dirección IP del cliente
 * @param maxRequests Máximo de solicitudes permitidas en la ventana
 * @param windowSeconds Duración de la ventana en segundos
 */
export function checkRateLimit(ip: string, maxRequests = 10, windowSeconds = 60): { success: boolean; remaining: number } {
  const now = Date.now();
  const record = rateLimitStore.get(ip);

  // Limpieza periódica de registros viejos si la tabla crece mucho
  if (rateLimitStore.size > 5000) {
    rateLimitStore.forEach((val, key) => {
      if (val.resetAt < now) rateLimitStore.delete(key);
    });
  }

  if (!record || record.resetAt < now) {
    rateLimitStore.set(ip, {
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
