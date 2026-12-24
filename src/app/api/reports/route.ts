import { NextRequest, NextResponse } from 'next/server';
import { createContentReportSchema } from '@/lib/validations/report';
import { getAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit, getClientIp, isRequestTooLarge } from '@/lib/utils/security';
import { verifyTurnstileToken } from '@/lib/utils/turnstile';
import { isAdminSupabaseConfigured } from '@/lib/config/site';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const rateLimit = checkRateLimit(`report_${ip}`, 10, 3600);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiadas denuncias enviadas desde esta conexión.' },
        { status: 429 }
      );
    }

    if (isRequestTooLarge(request.headers, 16 * 1024)) {
      return NextResponse.json(
        { error: 'La solicitud supera el tamaño máximo permitido.' },
        { status: 413 }
      );
    }

    const body = await request.json();
    const validationResult = createContentReportSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Datos de denuncia inválidos', details: validationResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    const turnstileResult = await verifyTurnstileToken(data.turnstileToken, ip);
    if (!turnstileResult.success) {
      return NextResponse.json(
        { error: 'Verificación de seguridad fallida.' },
        { status: 403 }
      );
    }

    if (!isAdminSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'El servidor no tiene configurada la conexión a la base de datos.' },
        { status: 503 }
      );
    }

    const admin = getAdminClient();

    // Verificar que el objetivo realmente existe (evita spam de denuncias huérfanas)
    const targetTable = data.targetType === 'missing_alert' ? 'missing_alerts' : 'found_reports';
    const { data: targetExists, error: lookupError } = await admin
      .from(targetTable)
      .select('id')
      .eq('id', data.targetId)
      .single();

    if (lookupError || !targetExists) {
      return NextResponse.json(
        { error: 'La publicación denunciada no existe o ya fue eliminada.' },
        { status: 404 }
      );
    }

    const { error: insertError } = await admin
      .from('content_reports')
      .insert({
        target_type: data.targetType,
        target_id: data.targetId,
        reason: data.reason,
        details: data.details || null,
        status: 'pending',
      });

    if (insertError) {
      console.error('Error insertando denuncia:', insertError.message);
      return NextResponse.json(
        { error: 'Error al registrar la denuncia en el sistema' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Denuncia recibida. El equipo de moderación la revisará a la brevedad.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error en POST /api/reports:', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json(
      { error: 'Error del servidor al procesar la denuncia' },
      { status: 500 }
    );
  }
}
