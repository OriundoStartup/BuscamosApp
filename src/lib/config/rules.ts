import type { ReportTargetType } from '@/lib/types/database';

/**
 * Reglas de negocio y constantes compartidas entre servidor y cliente.
 * Las que también existen en supabase/schema.sql se comparan en tests/unit/rules.test.ts.
 */

export const AGE_LIMITS = { min: 18, max: 130 } as const;

export const PHONE_MIN_LENGTH = 8;

/** Vigencia de alertas y reportes. La aplica la BD (`expires_at` en schema.sql). */
export const EXPIRATION_DAYS = 30;

export const MATCHING = {
  windowDays: 60,
  recentDays: 14,
  /** Tolerancia si el reporte es algo anterior a la fecha indicada por la familia. */
  earlyToleranceDays: 1,
  closeAgeDiff: 5,
  maxAgeDiff: 10,
  score: { sameComuna: 50, closeAge: 30, compatibleAge: 20, recentDate: 20, withinWindow: 10, max: 100 },
  /** Registros más recientes que se comparan por consulta. */
  candidateLimit: 100,
  maxResults: 30,
  maxSuggestions: 5,
} as const;

export interface RateLimitRule {
  prefix: string;
  max: number;
  windowSeconds: number;
}

export const RATE_LIMITS = {
  /** Compartido por todas las consultas públicas; holgado porque una red móvil agrupa a muchos usuarios en una IP. */
  publicRead: { prefix: 'read', max: 120, windowSeconds: 60 },
  createAlert: { prefix: 'create_alert', max: 5, windowSeconds: 3600 },
  updateAlert: { prefix: 'patch_alert', max: 10, windowSeconds: 300 },
  contact: { prefix: 'contact', max: 10, windowSeconds: 300 },
  createFound: { prefix: 'found', max: 10, windowSeconds: 3600 },
  createReport: { prefix: 'report', max: 10, windowSeconds: 3600 },
} as const satisfies Record<string, RateLimitRule>;

export const MAX_BODY_BYTES = {
  withPhoto: 8 * 1024 * 1024, // permite foto base64 de hasta 5 MB
  textOnly: 16 * 1024,
} as const;

export const EMERGENCY_CONTACTS = {
  carabineros: { phone: '133', label: '133 Carabineros' },
  pdi: { phone: '134', label: '134 PDI' },
} as const;

export const PLACEHOLDER_PHOTO = '/placeholder-avatar.svg';

export const ALERTS_CHANNEL = 'alerts_updates';
export const ALERT_EVENTS = ['alert_created', 'alert_updated', 'alert_hidden'] as const;
export type AlertEvent = (typeof ALERT_EVENTS)[number];

/** Token que emite el widget en desarrollo; el servidor lo rechaza en producción. */
export const DEV_TURNSTILE_TOKEN = 'dev-turnstile-token';
/** Prefijo de las claves de prueba oficiales de Cloudflare. */
export const TURNSTILE_TEST_KEY_PREFIX = '1x00000000';

/** Tabla que corresponde a cada tipo de contenido denunciable. */
export const REPORT_TARGET_TABLES = {
  missing_alert: 'missing_alerts',
  found_report: 'found_reports',
} as const satisfies Record<ReportTargetType, string>;
