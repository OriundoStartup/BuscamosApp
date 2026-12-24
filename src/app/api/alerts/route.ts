import { NextRequest, NextResponse } from 'next/server';
import { createAlertSchema } from '@/lib/validations/alert';
import { verifyTurnstileToken } from '@/lib/utils/turnstile';
import {
  checkRateLimit,
  generateManageToken,
  getClientIp,
  hashManageToken,
  isRequestTooLarge,
} from '@/lib/utils/security';
import {
  broadcastAlertsUpdate,
  getAdminClient,
  isAllowedPhotoUrl,
  uploadImageToStorage,
} from '@/lib/supabase/admin';
import { isAdminSupabaseConfigured, isPublicSupabaseConfigured } from '@/lib/config/site';
import { createClient as createPublicClient } from '@supabase/supabase-js';

const MAX_JSON_BODY_BYTES = 8 * 1024 * 1024; // ~8 MB (permite foto base64 de hasta 5 MB)

/**
 * GET /api/alerts: Listado público sanitizado de alertas activas usando clave anónima (defensa en profundidad)
 */
export async function GET(request: NextRequest) {
  try {
    if (!isPublicSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Base de datos no configurada.', alerts: [] },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const comuna = searchParams.get('comuna')?.trim();

    const publicClient = createPublicClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
    let query = publicClient
      .from('missing_alerts_public')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(50);

    if (comuna && comuna.toLowerCase() !== 'todas') {
      query = query.eq('comuna', comuna);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error listando alertas:', error.message);
      return NextResponse.json(
        { error: 'No se pudieron obtener las alertas activas.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ alerts: data || [] });
  } catch (error) {
    console.error('Error en GET /api/alerts:', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json(
      { error: 'Error inesperado al consultar alertas.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const rateLimit = checkRateLimit(`create_alert_${ip}`, 5, 3600);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiadas solicitudes desde esta conexión. Por favor espera antes de intentar nuevamente.' },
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
    const validationResult = createAlertSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Datos del formulario inválidos', details: validationResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    const turnstileResult = await verifyTurnstileToken(data.turnstileToken, ip);
    if (!turnstileResult.success) {
      return NextResponse.json(
        { error: 'Verificación de seguridad fallida. Por favor recarga e intenta de nuevo.' },
        { status: 403 }
      );
    }

    if (!isAdminSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'El servidor no tiene configurada la conexión a la base de datos.' },
        { status: 503 }
      );
    }

    // Procesar fotografía sin fallback falso y bloqueando URLs externas (anti IP-logging)
    let finalPhotoUrl = '';
    if (data.photoBase64) {
      try {
        finalPhotoUrl = await uploadImageToStorage(data.photoBase64);
      } catch (storageErr) {
        console.error('Error al subir foto:', storageErr instanceof Error ? storageErr.message : 'unknown');
        return NextResponse.json(
          { error: storageErr instanceof Error ? storageErr.message : 'No se pudo subir la fotografía. Reintenta.' },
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

    const rawManageToken = generateManageToken();
    const tokenHash = hashManageToken(rawManageToken);

    const admin = getAdminClient();
    const { data: inserted, error: insertError } = await admin
      .from('missing_alerts')
      .insert({
        full_name: data.fullName,
        nickname: data.nickname || null,
        age: data.age,
        gender: data.gender || null,
        physical_description: data.physicalDescription,
        medical_notes: data.medicalNotes || null,
        last_seen_location: data.lastSeenLocation,
        comuna: data.comuna,
        region: data.region,
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        last_seen_date: new Date(data.lastSeenDate).toISOString(),
        photo_url: finalPhotoUrl,
        contact_phone: data.contactPhone,
        manage_token_hash: tokenHash,
        status: 'active',
        is_hidden: false,
      })
      .select('id, created_at')
      .single();

    if (insertError || !inserted) {
      console.error('Error insertando alerta en BD:', insertError?.message);
      return NextResponse.json(
        { error: 'Error interno al registrar la alerta en la base de datos' },
        { status: 500 }
      );
    }

    await broadcastAlertsUpdate('alert_created');

    return NextResponse.json(
      {
        success: true,
        alertId: inserted.id,
        manageToken: rawManageToken,
        message: 'Alerta publicada con éxito',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error en POST /api/alerts:', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json(
      { error: 'Ocurrió un error inesperado al procesar la alerta' },
      { status: 500 }
    );
  }
}
