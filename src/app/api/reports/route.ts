import { NextRequest, NextResponse } from 'next/server';
import { createContentReportSchema } from '@/lib/validations/report';
import { getAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/utils/security';

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    const rateLimit = checkRateLimit(`report_${ip}`, 10, 3600);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiadas denuncias enviadas desde esta conexión.' },
        { status: 429 }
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
    const admin = getAdminClient();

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
      console.error('Error insertando denuncia:', insertError);
      return NextResponse.json(
        { error: 'Error al registrar la denuncia en el sistema' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Denuncia recibida. El equipo de moderación la revisará a la brevedad.',
    });
  } catch (error) {
    console.error('Error en POST /api/reports:', error);
    return NextResponse.json(
      { error: 'Error del servidor al procesar la denuncia' },
      { status: 500 }
    );
  }
}

