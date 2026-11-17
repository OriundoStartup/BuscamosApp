// Test de Validaciones de Esquemas Zod y Funciones de Seguridad
import { z } from 'zod';

const createAlertSchema = z.object({
  fullName: z.string().trim().min(3).max(100),
  age: z.coerce.number().int().min(18).max(130),
  physicalDescription: z.string().trim().min(10).max(1000),
  lastSeenLocation: z.string().trim().min(3).max(200),
  comuna: z.string().trim().min(2),
  region: z.string().trim().min(2),
  contactPhone: z.string().trim().min(8).max(20),
  consent: z.boolean().refine((val) => val === true),
  turnstileToken: z.string().min(1),
});

console.log('🧪 Iniciando pruebas de validación Zod...');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASÓ: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FALLÓ: ${message}`);
    failed++;
  }
}

// 1. Caso válido completo
const validPayload = {
  fullName: 'Juan Pérez Silva',
  age: '79',
  physicalDescription: 'Pelo canoso, chaleco azul marino y bastón.',
  lastSeenLocation: 'Estación de trenes central',
  comuna: 'Santiago',
  region: 'Región Metropolitana de Santiago',
  contactPhone: '+56912345678',
  consent: true,
  turnstileToken: 'test-token-ok',
};

const res1 = createAlertSchema.safeParse(validPayload);
assert(res1.success === true, 'Payload válido es aceptado correctamente');

// 2. Rechazo por consentimiento falso o ausente
const invalidConsentPayload = { ...validPayload, consent: false };
const res2 = createAlertSchema.safeParse(invalidConsentPayload);
assert(res2.success === false, 'Rechaza envío sin consentimiento explícito (Ley 19.628 / 21.719)');

// 3. Rechazo por edad inválida (menor a 18 o > 130)
const invalidAgePayload = { ...validPayload, age: 12 };
const res3 = createAlertSchema.safeParse(invalidAgePayload);
assert(res3.success === false, 'Rechaza edad fuera de rango para adultos mayores');

// 4. Rechazo por descripción demasiado corta (< 10 caracteres)
const shortDescPayload = { ...validPayload, physicalDescription: 'Alto' };
const res4 = createAlertSchema.safeParse(shortDescPayload);
assert(res4.success === false, 'Rechaza descripción física demasiado escueta');

// 5. Rechazo por falta de token de seguridad Turnstile
const missingCaptchaPayload = { ...validPayload, turnstileToken: '' };
const res5 = createAlertSchema.safeParse(missingCaptchaPayload);
assert(res5.success === false, 'Rechaza envío sin verificación Turnstile');

console.log(`\n📊 Resumen de pruebas Zod: ${passed} pasadas, ${failed} falladas.`);
if (failed > 0) process.exit(1);

