import { z } from 'zod';
import {
  ageSchema,
  chileanPhoneSchema,
  comunaSchema,
  coordinateFields,
  photoFields,
  turnstileField,
} from './common';

export const createAlertSchema = z.object({
  fullName: z
    .string({ error: 'El nombre es obligatorio' })
    .trim()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(100, 'El nombre es demasiado largo'),
  nickname: z.string().trim().max(50).optional().nullable(),
  age: ageSchema('La edad es obligatoria'),
  gender: z.string().trim().max(30).optional().nullable(),
  physicalDescription: z
    .string({ error: 'La descripción física y vestimenta es obligatoria' })
    .trim()
    .min(10, 'Describe con más detalle la vestimenta y rasgos (mínimo 10 caracteres)')
    .max(1000, 'La descripción no puede superar 1000 caracteres'),
  medicalNotes: z.string().trim().max(500).optional().nullable(),
  lastSeenLocation: z
    .string({ error: 'La referencia del lugar es obligatoria' })
    .trim()
    .min(3, 'Indica una referencia (ej. Frente al Metro, plaza central)')
    .max(200, 'La referencia es demasiado larga (no uses dirección particular exacta)'),
  comuna: comunaSchema,
  region: z
    .string({ error: 'La región es obligatoria' })
    .trim()
    .min(2, 'Selecciona una región válida'),
  lastSeenDate: z
    .string({ error: 'La fecha y hora aproximada es obligatoria' })
    .refine((val) => !isNaN(Date.parse(val)), { error: 'Fecha no válida' }),
  contactPhone: chileanPhoneSchema('El teléfono de contacto es obligatorio'),
  consent: z.literal(true, {
    error: 'Debes autorizar la difusión pública según la Ley 19.628 y 21.719 de Chile',
  }),
  ...coordinateFields,
  ...photoFields,
  ...turnstileField,
});

export type CreateAlertInput = z.infer<typeof createAlertSchema>;

export const updateAlertStatusSchema = z.object({
  alertId: z.guid('ID de alerta inválido'),
  token: z.string().min(10, 'Token de gestión inválido'),
  status: z.enum(['found', 'closed'], {
    error: 'Estado no válido',
  }),
});
