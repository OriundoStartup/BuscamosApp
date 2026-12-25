import { DEV_TURNSTILE_TOKEN, TURNSTILE_TEST_KEY_PREFIX } from '@/lib/config/rules';
import { isMissingOrExample } from '@/lib/config/placeholders.mjs';
import { errorMessage } from './errors';

/**
 * Verificación en el servidor de tokens de Cloudflare Turnstile (fail-closed en producción)
 */


export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<{ success: boolean; errorCodes?: string[] }> {
  if (!token || typeof token !== 'string') {
    return { success: false, errorCodes: ['missing-input-response'] };
  }

  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  const isProd = process.env.NODE_ENV === 'production';

  // Fail-closed en producción si falta la clave secreta real
  if (!secretKey || isMissingOrExample(secretKey)) {
    if (isProd) {
      console.error('TURNSTILE_SECRET_KEY no configurada en producción.');
      return { success: false, errorCodes: ['missing-input-secret'] };
    }
    return token === DEV_TURNSTILE_TOKEN
      ? { success: true }
      : { success: false, errorCodes: ['invalid-dev-token'] };
  }

  // En desarrollo/pruebas, las claves oficiales de prueba de Cloudflare solo se aceptan fuera de producción
  if (secretKey.startsWith(TURNSTILE_TEST_KEY_PREFIX)) {
    if (isProd) {
      console.error('Clave de prueba de Turnstile detectada en producción.');
      return { success: false, errorCodes: ['test-secret-in-production'] };
    }
    return { success: true };
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', token);
    if (remoteIp && remoteIp !== 'unknown') {
      formData.append('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
      },
    });

    if (!res.ok) {
      return { success: false, errorCodes: ['siteverify-http-error'] };
    }

    const data = await res.json();
    return {
      success: Boolean(data.success),
      errorCodes: data['error-codes'],
    };
  } catch (error) {
    console.error('Error al validar Turnstile con Cloudflare:', errorMessage(error));
    return { success: false, errorCodes: ['verification-failed'] };
  }
}
