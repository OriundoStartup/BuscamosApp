import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  isAdminSupabaseConfigured,
  isPublicSupabaseConfigured,
} from '@/lib/config/site';
import { isMissingOrExample } from '@/lib/config/placeholders.mjs';
import { AGE_LIMITS, EXPIRATION_DAYS, MATCHING } from '@/lib/config/rules';
import { ALL_COMUNAS, CHILE_REGIONES } from '@/lib/utils/chilean-data';
import { evaluateMatch } from '@/lib/utils/matching';
import { comunaSchema, regionSchema } from '@/lib/validations/common';

const read = (file: string) => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');

describe('regiones y comunas', () => {
  it('incluye las 16 regiones y 346 comunas sin repetir', () => {
    expect(CHILE_REGIONES).toHaveLength(16);
    expect(CHILE_REGIONES.flatMap((r) => r.comunas)).toHaveLength(346);
    expect(ALL_COMUNAS).toHaveLength(346);
    expect(CHILE_REGIONES.find((r) => r.comunas.includes('Chillán'))?.region).toBe('Región de Ñuble');
  });

  it('solo acepta nombres oficiales de comuna', () => {
    expect(comunaSchema.safeParse('Chillán Viejo').success).toBe(true);
    expect(comunaSchema.safeParse('').success).toBe(false);
    expect(comunaSchema.safeParse('Otra').success).toBe(false);
  });

  it('solo acepta nombres oficiales de región', () => {
    for (const { region } of CHILE_REGIONES) expect(regionSchema.safeParse(region).success, region).toBe(true);
    expect(regionSchema.safeParse('').success).toBe(false);
    expect(regionSchema.safeParse('R'.repeat(4_000_000)).success).toBe(false);
  });
});

describe('evaluateMatch', () => {
  const reportDate = new Date('2026-12-24T12:00:00Z');
  const daysBefore = (days: number) => new Date(reportDate.getTime() - days * 86_400_000).toISOString();
  const alert = { comuna: 'Ñuñoa', age: 80, last_seen_date: daysBefore(1) };
  const report = { comuna: 'Ñuñoa', estimated_age: 78, created_at: reportDate.toISOString() };

  it('puntúa según edad y fecha', () => {
    expect(evaluateMatch(alert, report)?.score).toBe(100);
    expect(evaluateMatch(alert, { ...report, estimated_age: 70 })?.score).toBe(90);
    expect(evaluateMatch(alert, { ...report, estimated_age: null })?.score).toBe(70);
    expect(evaluateMatch({ ...alert, last_seen_date: daysBefore(30) }, report)?.score).toBe(90);
  });

  it('descarta otra comuna, edad incompatible o más de 60 días', () => {
    expect(evaluateMatch(alert, { ...report, comuna: 'Macul' })).toBeNull();
    expect(evaluateMatch(alert, { ...report, estimated_age: 69 })).toBeNull();
    expect(evaluateMatch({ ...alert, last_seen_date: daysBefore(MATCHING.windowDays) }, report)).not.toBeNull();
    expect(evaluateMatch({ ...alert, last_seen_date: daysBefore(MATCHING.windowDays + 1) }, report)).toBeNull();
  });

  it('conserva sin puntaje de fecha un extravío posterior al hallazgo', () => {
    expect(evaluateMatch({ ...alert, last_seen_date: daysBefore(-3) }, report)?.score).toBe(80);
  });
});

describe('valores de ejemplo', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('los valores de .env.example no cuentan como configuración real', () => {
    const example = Object.fromEntries(
      [...read('.env.example').matchAll(/^([A-Z_]+)="(.*)"/gm)].map((m) => [m[1], m[2]])
    );
    const keys = [
      'NEXT_PUBLIC_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
      'TURNSTILE_SECRET_KEY',
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
    ];
    for (const key of keys) {
      expect(example[key], key).toBeTruthy();
      expect(isMissingOrExample(example[key]), key).toBe(true);
      vi.stubEnv(key, example[key]);
    }
    expect(isPublicSupabaseConfigured()).toBe(false);
    expect(isAdminSupabaseConfigured()).toBe(false);
  });

  it('acepta valores reales', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abcdefghijklmnopqrst.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'una-clave');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'otra-clave');
    expect(isPublicSupabaseConfigured()).toBe(true);
    expect(isAdminSupabaseConfigured()).toBe(true);
  });
});

describe('constantes que también están en schema.sql', () => {
  const sql = read('supabase/schema.sql');

  it('coinciden con la base de datos', () => {
    const intervals = [...sql.matchAll(/INTERVAL '(\d+) days'/g)].map((m) => Number(m[1]));
    expect(intervals.length).toBeGreaterThan(0);
    expect(new Set(intervals)).toEqual(new Set([EXPIRATION_DAYS]));
    expect(sql).toContain(`CHECK (age >= ${AGE_LIMITS.min} AND age <= ${AGE_LIMITS.max})`);
    expect(sql).toContain(`file_size_limit = ${MAX_IMAGE_BYTES}`);
    expect(sql).toContain(`ARRAY[${ALLOWED_IMAGE_MIME_TYPES.map((t) => `'${t}'`).join(', ')}]`);
  });
});
