import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminSupabaseConfigured } from '@/lib/config/site';
import { RATE_LIMITS, type RateLimitRule } from '@/lib/config/rules';
import { isAllowedPhotoUrl, uploadImageToStorage } from '@/lib/supabase/admin';
import { errorMessage } from '@/lib/utils/errors';
import { getClientIp, isRequestTooLarge } from '@/lib/utils/security';
import { isWithinRateLimit } from './rate-limit';
import { verifyTurnstileToken } from '@/lib/utils/turnstile';

type Guarded<T> = { data: T; response?: never } | { data?: never; response: NextResponse };

export function jsonError(error: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Devuelve una respuesta 429 si la IP superó el límite, o null si puede continuar. */
export async function enforceRateLimit(
  request: NextRequest,
  rule: RateLimitRule,
  message: string
): Promise<NextResponse | null> {
  const allowed = await isWithinRateLimit(rule, getClientIp(request.headers));
  return allowed ? null : jsonError(message, 429);
}

/** Límite común de las consultas públicas (GET). */
export function enforceReadLimit(request: NextRequest): Promise<NextResponse | null> {
  return enforceRateLimit(
    request,
    RATE_LIMITS.publicRead,
    'Demasiadas consultas desde esta conexión. Espera un minuto y vuelve a intentar.'
  );
}

/** Devuelve una respuesta 503 si el servidor no puede usar la base de datos. */
export function requireDatabase(extra?: Record<string, unknown>): NextResponse | null {
  return isAdminSupabaseConfigured()
    ? null
    : jsonError('El servidor no tiene configurada la conexión a la base de datos.', 503, extra);
}

/**
 * Controles comunes de los formularios públicos, en orden de costo:
 * límite por IP → tamaño → esquema Zod → Turnstile → base de datos disponible.
 */
export async function guardPublicForm<S extends z.ZodType<{ turnstileToken: string }>>(
  request: NextRequest,
  options: {
    schema: S;
    rateLimit: RateLimitRule;
    maxBytes: number;
    messages: { rateLimited: string; invalid: string };
  }
): Promise<Guarded<z.output<S>>> {
  const limited = await enforceRateLimit(request, options.rateLimit, options.messages.rateLimited);
  if (limited) return { response: limited };

  if (isRequestTooLarge(request.headers, options.maxBytes)) {
    return { response: jsonError('La solicitud supera el tamaño máximo permitido.', 413) };
  }

  const parsed = options.schema.safeParse(await request.json());
  if (!parsed.success) {
    return {
      response: jsonError(options.messages.invalid, 400, {
        details: z.flattenError(parsed.error).fieldErrors,
      }),
    };
  }

  const turnstile = await verifyTurnstileToken(
    parsed.data.turnstileToken,
    getClientIp(request.headers)
  );
  if (!turnstile.success) {
    return {
      response: jsonError('Verificación de seguridad fallida. Por favor recarga e intenta de nuevo.', 403),
    };
  }

  const unavailable = requireDatabase();
  return unavailable ? { response: unavailable } : { data: parsed.data };
}

/** Sube la foto en base64 o acepta una URL del bucket propio (bloquea URLs externas: anti IP-logging). */
export async function resolvePhotoUrl(input: {
  photoBase64?: string | null;
  photoUrl?: string | null;
}): Promise<Guarded<string | null>> {
  if (input.photoBase64) {
    try {
      return { data: await uploadImageToStorage(input.photoBase64) };
    } catch (err) {
      console.error('Error al subir foto:', errorMessage(err));
      return { response: jsonError(errorMessage(err, 'No se pudo subir la fotografía. Reintenta.'), 400) };
    }
  }

  if (input.photoUrl && !isAllowedPhotoUrl(input.photoUrl)) {
    return {
      response: jsonError('URL de fotografía no permitida. Sube la foto directamente desde el formulario.', 400),
    };
  }

  return { data: input.photoUrl || null };
}
