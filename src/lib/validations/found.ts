import { z } from 'zod';
import {
  ageSchema,
  chileanPhoneSchema,
  comunaSchema,
  coordinateFields,
  photoFields,
  turnstileField,
} from './common';

export const createFoundReportSchema = z.object({
  reporterPhone: chileanPhoneSchema('Tu teléfono de contacto es obligatorio'),
  estimatedAge: ageSchema().optional().nullable(),
  foundLocation: z
    .string({ error: 'El lugar donde lo encontraste es obligatorio' })
    .trim()
    .min(3, 'Indica una referencia (ej. Esquina Los Leones con Providencia)')
    .max(200, 'Texto de ubicación demasiado largo'),
  comuna: comunaSchema,
  description: z
    .string({ error: 'Describe el estado o vestimenta' })
    .trim()
    .min(5, 'Describe brevemente cómo está la persona (mínimo 5 caracteres)')
    .max(1000, 'Descripción demasiado extensa'),
  ...coordinateFields,
  ...photoFields,
  ...turnstileField,
});

export type CreateFoundReportInput = z.infer<typeof createFoundReportSchema>;
