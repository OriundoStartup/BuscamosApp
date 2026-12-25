import { z } from 'zod';
import { turnstileField } from './common';

export const createContentReportSchema = z.object({
  targetType: z.enum(['missing_alert', 'found_report']),
  targetId: z.guid('ID de objetivo inválido'),
  reason: z
    .string({ error: 'El motivo es obligatorio' })
    .trim()
    .min(3, 'Indica el motivo')
    .max(100),
  details: z.string().trim().max(500).optional().nullable(),
  ...turnstileField,
});

export type CreateContentReportInput = z.infer<typeof createContentReportSchema>;
