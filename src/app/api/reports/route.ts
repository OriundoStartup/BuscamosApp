import { NextRequest, NextResponse } from 'next/server';
import { createContentReportSchema } from '@/lib/validations/report';
import { getAdminClient } from '@/lib/supabase/admin';
import { errorMessage } from '@/lib/utils/errors';
import { MAX_BODY_BYTES, RATE_LIMITS, REPORT_TARGET_TABLES } from '@/lib/config/rules';
import { guardPublicForm } from '@/lib/api/public-form';

export async function POST(request: NextRequest) {
  try {
    const form = await guardPublicForm(request, {
      schema: createContentReportSchema,
      rateLimit: RATE_LIMITS.createReport,
      maxBytes: MAX_BODY_BYTES.textOnly,
      messages: {
        rateLimited: 'Demasiadas denuncias enviadas desde esta conexión.',
        invalid: 'Datos de denuncia inválidos',
      },
    });
    if (form.response) return form.response;
    const data = form.data;

    const admin = getAdminClient();

    // Verificar que el objetivo realmente existe (evita spam de denuncias huérfanas)
    const { data: targetExists, error: lookupError } = await admin
      .from(REPORT_TARGET_TABLES[data.targetType])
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
    console.error('Error en POST /api/reports:', errorMessage(error));
    return NextResponse.json(
      { error: 'Error del servidor al procesar la denuncia' },
      { status: 500 }
    );
  }
}
