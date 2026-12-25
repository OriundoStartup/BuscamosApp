import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminClient } from '@/lib/supabase/admin';
import { buildWhatsAppLink } from '@/lib/utils/phone';
import { errorMessage } from '@/lib/utils/errors';
import { isUuid } from '@/lib/utils/uuid';
import { SITE_CONFIG } from '@/lib/config/site';
import { MAX_BODY_BYTES, RATE_LIMITS } from '@/lib/config/rules';
import { guardPublicForm, jsonError } from '@/lib/api/public-form';
import { turnstileField } from '@/lib/validations/common';

const contactRequestSchema = z.object(turnstileField);

/**
 * GET deshabilitado: evita scraping automatizado de números telefónicos y prefetching de enlaces.
 */
export async function GET() {
  return NextResponse.json(
    { error: 'Usa POST con verificación de seguridad para solicitar el contacto.' },
    { status: 405, headers: { Allow: 'POST' } }
  );
}

/**
 * POST /api/alerts/[id]/contact: Intermediación segura de contacto tras validar Turnstile y rate limit.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: alertId } = await params;
    if (!isUuid(alertId)) return jsonError('ID de alerta inválido', 400);

    const form = await guardPublicForm(request, {
      schema: contactRequestSchema,
      rateLimit: RATE_LIMITS.contact,
      maxBytes: MAX_BODY_BYTES.textOnly,
      messages: {
        rateLimited: 'Demasiadas consultas de contacto. Por favor aguarda unos minutos.',
        invalid: 'Completa la verificación de seguridad para contactar.',
      },
    });
    if (form.response) return form.response;

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('missing_alerts')
      .select('full_name, contact_phone, is_hidden, status, expires_at, anonymized_at')
      .eq('id', alertId)
      .single();

    const isExpired = data?.expires_at ? new Date(data.expires_at).getTime() <= Date.now() : false;

    if (error || !data || data.is_hidden || data.status !== 'active' || data.anonymized_at || isExpired) {
      return NextResponse.json(
        { error: 'La alerta solicitada no está disponible para contacto' },
        { status: 404 }
      );
    }

    const message = `Hola, me comunico respecto a la alerta de búsqueda de ${data.full_name} publicada en la ${SITE_CONFIG.appName}. Tengo información que podría ser de ayuda.`;
    const whatsappUrl = buildWhatsAppLink(data.contact_phone, message);

    return NextResponse.json(
      {
        success: true,
        whatsappUrl,
        targetName: data.full_name,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Error en POST /api/alerts/[id]/contact:', errorMessage(err));
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}
