import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminClient } from '@/lib/supabase/admin';
import { buildWhatsAppLink } from '@/lib/utils/phone';
import { checkRateLimit, getClientIp } from '@/lib/utils/security';
import { verifyTurnstileToken } from '@/lib/utils/turnstile';
import { isAdminSupabaseConfigured } from '@/lib/config/site';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const contactRequestSchema = z.object({
  turnstileToken: z.string().min(1, 'Verificación de seguridad requerida'),
});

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
  { params }: { params: { id: string } }
) {
  try {
    const alertId = params.id;
    if (!UUID_REGEX.test(alertId)) {
      return NextResponse.json({ error: 'ID de alerta inválido' }, { status: 400 });
    }

    const ip = getClientIp(request.headers);
    const rateLimit = checkRateLimit(`contact_${ip}`, 10, 300);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiadas consultas de contacto. Por favor aguarda unos minutos.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = contactRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Completa la verificación de seguridad para contactar.' },
        { status: 400 }
      );
    }

    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
    if (!turnstile.success) {
      return NextResponse.json(
        { error: 'Verificación de seguridad fallida.' },
        { status: 403 }
      );
    }

    if (!isAdminSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Servicio de contacto no disponible' },
        { status: 503 }
      );
    }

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

    const message = `Hola, me comunico respecto a la alerta de búsqueda de ${data.full_name} publicada en la Red de Búsqueda Ciudadana. Tengo información que podría ser de ayuda.`;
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
    console.error('Error en POST /api/alerts/[id]/contact:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}
