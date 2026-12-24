import { z } from 'zod';

export const createContentReportSchema = z.object({
  targetType: z.enum(['missing_alert', 'found_report']),
  targetId: z.string().uuid('ID de objetivo inválido'),
  reason: z
    .string({ required_error: 'El motivo es obligatorio' })
    .trim()
    .min(3, 'Indica el motivo')
    .max(100),
  details: z.string().trim().max(500).optional().nullable(),
  turnstileToken: z
    .string({ required_error: 'Por favor completa la verificación de seguridad' })
    .min(1, 'Token de seguridad requerido'),
});

export type CreateContentReportInput = z.infer<typeof createContentReportSchema>;
