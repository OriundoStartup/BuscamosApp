/**
 * Verificación en el servidor de tokens de Cloudflare Turnstile
 */

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<{ success: boolean; errorCodes?: string[] }> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  // En entorno de desarrollo o prueba local sin secret key configurada
  if (!secretKey || secretKey === 'tu-turnstile-secret-key' || secretKey.startsWith('1x0000000000000000000000000000000AA')) {
    // Si se usa la clave de prueba de Cloudflare o mock
    if (token === 'mock-turnstile-token' || token.startsWith('XXXX.') || secretKey?.startsWith('1x00000000')) {
      return { success: true };
    }
  }

  if (!token) {
    return { success: false, errorCodes: ['missing-input-response'] };
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secretKey || '');
    formData.append('response', token);
    if (remoteIp) {
      formData.append('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
      },
    });

    const data = await res.json();
    return {
      success: !!data.success,
      errorCodes: data['error-codes'],
    };
  } catch (error) {
    console.error('Error al validar Turnstile con Cloudflare:', error);
    // En caso de caída de la red externa en pruebas, permitir fallback seguro si se define
    return { success: false, errorCodes: ['verification-failed'] };
  }
}

