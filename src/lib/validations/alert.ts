import { z } from 'zod';

const chileanPhoneSchema = z
  .string({ required_error: 'El teléfono de contacto es obligatorio' })
  .trim()
  .min(8, 'Ingresa un teléfono válido de Chile (ej. 9 1234 5678)')
  .max(20, 'Teléfono demasiado largo')
  .refine((val) => {
    const digits = val.replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 12;
  }, 'El teléfono debe contener entre 8 y 12 dígitos');

export const createAlertSchema = z.object({
  fullName: z
    .string({ required_error: 'El nombre es obligatorio' })
    .trim()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(100, 'El nombre es demasiado largo'),
  nickname: z.string().trim().max(50).optional().nullable(),
  age: z.coerce
    .number({ required_error: 'La edad es obligatoria' })
    .int('La edad debe ser un número entero')
    .min(18, 'La edad debe ser mayor o igual a 18 años')
    .max(130, 'Edad fuera de rango válido'),
  gender: z.string().trim().max(30).optional().nullable(),
  physicalDescription: z
    .string({ required_error: 'La descripción física y vestimenta es obligatoria' })
    .trim()
    .min(10, 'Describe con más detalle la vestimenta y rasgos (mínimo 10 caracteres)')
    .max(1000, 'La descripción no puede superar 1000 caracteres'),
  medicalNotes: z.string().trim().max(500).optional().nullable(),
  lastSeenLocation: z
    .string({ required_error: 'La referencia del lugar es obligatoria' })
    .trim()
    .min(3, 'Indica una referencia (ej. Frente al Metro, plaza central)')
    .max(200, 'La referencia es demasiado larga (no uses dirección particular exacta)'),
  comuna: z
    .string({ required_error: 'La comuna es obligatoria' })
    .trim()
    .min(2, 'Selecciona una comuna válida'),
  region: z
    .string({ required_error: 'La región es obligatoria' })
    .trim()
    .min(2, 'Selecciona una región válida'),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  lastSeenDate: z
    .string({ required_error: 'La fecha y hora aproximada es obligatoria' })
    .refine((val) => !isNaN(Date.parse(val)), { message: 'Fecha no válida' }),
  photoBase64: z.string().optional().nullable(),
  photoUrl: z
    .string()
    .url('URL de foto inválida')
    .refine((val) => val.startsWith('https://'), 'La URL de la foto debe usar HTTPS')
    .optional()
    .nullable(),
  contactPhone: chileanPhoneSchema,
  consent: z
    .boolean()
    .refine((val) => val === true, {
      message: 'Debes autorizar la difusión pública según la Ley 19.628 y 21.719 de Chile',
    }),
  turnstileToken: z
    .string({ required_error: 'Por favor completa la verificación de seguridad' })
    .min(1, 'Token de seguridad requerido'),
});

export type CreateAlertInput = z.infer<typeof createAlertSchema>;

export const updateAlertStatusSchema = z.object({
  alertId: z.string().uuid('ID de alerta inválido'),
  token: z.string().min(10, 'Token de gestión inválido'),
  status: z.enum(['found', 'closed'], {
    required_error: 'Estado no válido',
  }),
});
