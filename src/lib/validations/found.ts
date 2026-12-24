import { z } from 'zod';

const chileanPhoneSchema = z
  .string({ required_error: 'Tu teléfono de contacto es obligatorio' })
  .trim()
  .min(8, 'Ingresa un teléfono chileno válido (ej. 9 1234 5678)')
  .max(20, 'Teléfono demasiado largo')
  .refine((val) => {
    const digits = val.replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 12;
  }, 'El teléfono debe contener entre 8 y 12 dígitos');

export const createFoundReportSchema = z.object({
  reporterPhone: chileanPhoneSchema,
  estimatedAge: z.coerce
    .number()
    .int('La edad estimada debe ser un entero')
    .min(18, 'Estimación de edad mínima 18')
    .max(130, 'Edad estimada fuera de rango')
    .optional()
    .nullable(),
  foundLocation: z
    .string({ required_error: 'El lugar donde lo encontraste es obligatorio' })
    .trim()
    .min(3, 'Indica una referencia (ej. Esquina Los Leones con Providencia)')
    .max(200, 'Texto de ubicación demasiado largo'),
  comuna: z
    .string({ required_error: 'La comuna es obligatoria' })
    .trim()
    .min(2, 'Selecciona la comuna'),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  description: z
    .string({ required_error: 'Describe el estado o vestimenta' })
    .trim()
    .min(5, 'Describe brevemente cómo está la persona (mínimo 5 caracteres)')
    .max(1000, 'Descripción demasiado extensa'),
  photoBase64: z.string().optional().nullable(),
  photoUrl: z
    .string()
    .url('URL de foto inválida')
    .refine((val) => val.startsWith('https://'), 'La URL de la foto debe usar HTTPS')
    .optional()
    .nullable(),
  turnstileToken: z
    .string({ required_error: 'Por favor completa la verificación de seguridad' })
    .min(1, 'Token de seguridad requerido'),
});

export type CreateFoundReportInput = z.infer<typeof createFoundReportSchema>;
