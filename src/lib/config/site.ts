/**
 * Configuración centralizada de la aplicación (sin nombres, correos ni credenciales hardcodeadas).
 * Permite migrar fácilmente de persona natural a organización cambiando solo variables de entorno.
 */

export const SITE_CONFIG = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || 'Red de Búsqueda Ciudadana',
  appSubtitle: process.env.NEXT_PUBLIC_APP_SUBTITLE || 'Adultos Mayores · Iniciativa Gratuita',
  responsibleName: process.env.NEXT_PUBLIC_RESPONSIBLE_NAME || '[NOMBRE RESPONSABLE]',
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || '[CORREO CONTACTO]',
  legalUpdatedAt: process.env.NEXT_PUBLIC_LEGAL_UPDATED_AT || 'Pendiente de revisión legal',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '',
  retentionDays: Math.max(1, Number(process.env.ALERT_RETENTION_DAYS || '30') || 30),
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function isSupabaseUrlConfigured(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !parsed.hostname.includes('placeholder')
    );
  } catch {
    return false;
  }
}

export function isPublicSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return (
    isSupabaseUrlConfigured(url) &&
    Boolean(anonKey) &&
    !anonKey!.includes('placeholder')
  );
}

export function isAdminSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return (
    isSupabaseUrlConfigured(url) &&
    Boolean(serviceKey) &&
    !serviceKey!.includes('placeholder')
  );
}
