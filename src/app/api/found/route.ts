import { NextRequest, NextResponse } from 'next/server';
import { createFoundReportSchema } from '@/lib/validations/found';
import { verifyTurnstileToken } from '@/lib/utils/turnstile';
import { checkRateLimit, getClientIp, isRequestTooLarge } from '@/lib/utils/security';
import { getAdminClient, isAllowedPhotoUrl, uploadImageToStorage } from '@/lib/supabase/admin';
import { isAdminSupabaseConfigured } from '@/lib/config/site';

const MAX_JSON_BODY_BYTES = 8 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const rateLimit = checkRateLimit(`found_${ip}`, 10, 3600);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiadas solicitudes. Por favor espera antes de enviar otro reporte.' },
        { status: 429 }
      );
    }

    if (isRequestTooLarge(request.headers, MAX_JSON_BODY_BYTES)) {
      return NextResponse.json(
        { error: 'La solicitud supera el tamaño máximo permitido.' },
        { status: 413 }
      );
    }

    const body = await request.json();
    const validationResult = createFoundReportSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Datos incompletos', details: validationResult.error.flatten().fieldErrors },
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

    let finalPhotoUrl: string | null = null;
    if (data.photoBase64) {
      try {
        finalPhotoUrl = await uploadImageToStorage(data.photoBase64);
      } catch (err) {
        console.error('Error al subir foto del reporte encontrado:', err instanceof Error ? err.message : 'unknown');
        return NextResponse.json(
          { error: err instanceof Error ? err.message : 'No se pudo subir la fotografía. Reintenta.' },
          { status: 400 }
        );
      }
    } else if (data.photoUrl) {
      if (!isAllowedPhotoUrl(data.photoUrl)) {
        return NextResponse.json(
          { error: 'URL de fotografía no permitida. Sube la foto directamente desde el formulario.' },
          { status: 400 }
        );
      }
      finalPhotoUrl = data.photoUrl;
    }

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
        photo_url: finalPhotoUrl,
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

    // Coincidencias por comuna, rango de edad (±10 años) y ventana de fecha (60 días)
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    let matchesQuery = admin
      .from('missing_alerts_public')
      .select('id, full_name, nickname, age, comuna, photo_url, last_seen_date, physical_description')
      .eq('status', 'active')
      .eq('comuna', data.comuna)
      .gte('last_seen_date', sixtyDaysAgo)
      .order('created_at', { ascending: false })
      .limit(5);

    if (typeof data.estimatedAge === 'number') {
      matchesQuery = matchesQuery
        .gte('age', Math.max(18, data.estimatedAge - 10))
        .lte('age', Math.min(130, data.estimatedAge + 10));
    }

    const { data: matchedAlerts } = await matchesQuery;

    return NextResponse.json(
      {
        success: true,
        reportId: inserted.id,
        potentialMatches: matchedAlerts || [],
        message: 'Reporte registrado correctamente.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error en POST /api/found:', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json(
      { error: 'Ocurrió un error inesperado al procesar el reporte' },
      { status: 500 }
    );
  }
}
