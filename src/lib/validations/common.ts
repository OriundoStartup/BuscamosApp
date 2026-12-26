import { z } from 'zod';
import { AGE_LIMITS, PHONE_MIN_LENGTH } from '@/lib/config/rules';
import { ALL_COMUNAS, CHILE_REGIONES } from '@/lib/utils/chilean-data';

/** Campos compartidos por los formularios públicos. */

export function chileanPhoneSchema(requiredMessage: string) {
  return z
    .string({ error: requiredMessage })
    .trim()
    .min(PHONE_MIN_LENGTH, 'Ingresa un teléfono válido de Chile (ej. 9 1234 5678)')
    .max(20, 'Teléfono demasiado largo')
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 8 && digits.length <= 12;
    }, 'El teléfono debe contener entre 8 y 12 dígitos');
}

export function ageSchema(requiredMessage = 'La edad debe ser un número') {
  return z.coerce
    .number({ error: requiredMessage })
    .int('La edad debe ser un número entero')
    .min(AGE_LIMITS.min, `La edad debe ser mayor o igual a ${AGE_LIMITS.min} años`)
    .max(AGE_LIMITS.max, 'Edad fuera de rango válido');
}

const comunas = new Set(ALL_COMUNAS);

/** Exige el nombre oficial, porque las coincidencias se buscan por comuna. */
export const comunaSchema = z
  .string({ error: 'La comuna es obligatoria' })
  .trim()
  .refine((val) => comunas.has(val), 'Selecciona una comuna válida');

const regiones = new Set(CHILE_REGIONES.map((r) => r.region));

export const regionSchema = z
  .string({ error: 'La región es obligatoria' })
  .trim()
  .refine((val) => regiones.has(val), 'Selecciona una región válida');

export const coordinateFields = {
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
};

export const photoFields = {
  photoBase64: z.string().optional().nullable(),
  photoUrl: z
    .url('URL de foto inválida')
    .refine((val) => val.startsWith('https://'), 'La URL de la foto debe usar HTTPS')
    .optional()
    .nullable(),
};

export const turnstileField = {
  turnstileToken: z
    .string({ error: 'Por favor completa la verificación de seguridad' })
    .min(1, 'Token de seguridad requerido'),
};
