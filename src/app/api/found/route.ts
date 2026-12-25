import { NextRequest, NextResponse } from 'next/server';
import { createFoundReportSchema } from '@/lib/validations/found';
import { errorMessage } from '@/lib/utils/errors';
import { evaluateMatch } from '@/lib/utils/matching';
import { getAdminClient } from '@/lib/supabase/admin';
import { MATCHING, MAX_BODY_BYTES, RATE_LIMITS } from '@/lib/config/rules';
import { guardPublicForm, resolvePhotoUrl } from '@/lib/api/public-form';
import type { SuggestedAlert } from '@/lib/types/database';

export async function POST(request: NextRequest) {
  try {
    const form = await guardPublicForm(request, {
      schema: createFoundReportSchema,
      rateLimit: RATE_LIMITS.createFound,
      maxBytes: MAX_BODY_BYTES.withPhoto,
      messages: {
        rateLimited: 'Demasiadas solicitudes. Por favor espera antes de enviar otro reporte.',
        invalid: 'Datos incompletos',
      },
    });
    if (form.response) return form.response;
    const data = form.data;

    const photo = await resolvePhotoUrl(data);
    if (photo.response) return photo.response;

    const admin = getAdminClient();

    const { data: inserted, error: insertError } = await admin
      .from('found_reports')
      .insert({
        reporter_phone: data.reporterPhone,
        estimated_age: data.estimatedAge ?? null,
        found_location: data.foundLocation,
        comuna: data.comuna,
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        description: data.description,
        photo_url: photo.data,
        status: 'pending',
        is_hidden: false,
      })
      .select('id, created_at')
      .single();

    if (insertError || !inserted) {
      console.error('Error insertando reporte encontrado:', insertError?.message);
      return NextResponse.json(
        { error: 'Error interno al registrar el reporte' },
        { status: 500 }
      );
    }

    const { data: candidates, error: candidatesError } = await admin
      .from('missing_alerts_public')
      .select('id, full_name, nickname, age, comuna, photo_url, last_seen_date, physical_description')
      .eq('status', 'active')
      .eq('comuna', data.comuna)
      .order('created_at', { ascending: false })
      .limit(MATCHING.candidateLimit);

    if (candidatesError) {
      console.error('Error buscando coincidencias del reporte:', candidatesError.message);
    }

    const report = {
      comuna: data.comuna,
      estimated_age: data.estimatedAge,
      created_at: inserted.created_at,
    };
    const potentialMatches = ((candidates || []) as SuggestedAlert[])
      .map((alert) => ({ alert, score: evaluateMatch(alert, report)?.score ?? 0 }))
      .filter((match) => match.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MATCHING.maxSuggestions)
      .map((match) => match.alert);

    return NextResponse.json(
      {
        success: true,
        reportId: inserted.id,
        potentialMatches,
        message: 'Reporte registrado correctamente.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error en POST /api/found:', errorMessage(error));
    return NextResponse.json(
      { error: 'Ocurrió un error inesperado al procesar el reporte' },
      { status: 500 }
    );
  }
}
