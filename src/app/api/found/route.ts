import { NextRequest, NextResponse } from 'next/server';
import { createFoundReportSchema } from '@/lib/validations/found';
import { verifyTurnstileToken } from '@/lib/utils/turnstile';
import { checkRateLimit } from '@/lib/utils/security';
import { getAdminClient, uploadImageToStorage } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    const rateLimit = checkRateLimit(`found_${ip}`, 10, 3600);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiadas solicitudes. Por favor espera antes de enviar otro reporte.' },
        { status: 429 }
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

    // Validación Turnstile
    const turnstileResult = await verifyTurnstileToken(data.turnstileToken, ip);
    if (!turnstileResult.success) {
      return NextResponse.json(
        { error: 'Verificación de seguridad fallida.' },
        { status: 403 }
      );
    }

    // Procesar foto opcional
    let finalPhotoUrl = data.photoUrl || null;
    if (data.photoBase64) {
      try {
        finalPhotoUrl = await uploadImageToStorage(data.photoBase64);
      } catch (err) {
        console.warn('No se pudo subir foto del reporte encontrado:', err);
      }
    }

    const admin = getAdminClient();

    // Inserción en base de datos
    const { data: inserted, error: insertError } = await admin
      .from('found_reports')
      .insert({
        reporter_phone: data.reporterPhone,
        estimated_age: data.estimatedAge || null,
        found_location: data.foundLocation,
        comuna: data.comuna,
        lat: data.lat || null,
        lng: data.lng || null,
        description: data.description,
        photo_url: finalPhotoUrl,
        status: 'pending',
        is_hidden: false,
      })
      .select('id, created_at')
      .single();

    if (insertError) {
      console.error('Error insertando reporte encontrado:', insertError);
      return NextResponse.json(
        { error: 'Error interno al registrar el reporte' },
        { status: 500 }
      );
    }

    // Búsqueda inteligente de coincidencias automáticas
    // Coincidencias por misma comuna y alertas activas
    let matchesQuery = admin
      .from('missing_alerts_public')
      .select('id, full_name, nickname, age, comuna, photo_url, last_seen_date, physical_description')
      .eq('status', 'active')
      .eq('comuna', data.comuna)
      .order('created_at', { ascending: false })
      .limit(5);

    const { data: matchedAlerts } = await matchesQuery;

    return NextResponse.json({
      success: true,
      reportId: inserted.id,
      potentialMatches: matchedAlerts || [],
      message: 'Reporte registrado correctamente.',
    });
  } catch (error) {
    console.error('Error en POST /api/found:', error);
    return NextResponse.json(
      { error: 'Ocurrió un error inesperado al procesar el reporte' },
      { status: 500 }
    );
  }
}

