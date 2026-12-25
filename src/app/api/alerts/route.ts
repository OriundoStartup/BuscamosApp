import { NextRequest, NextResponse } from 'next/server';
import { createAlertSchema } from '@/lib/validations/alert';
import { generateManageToken, hashManageToken } from '@/lib/utils/security';
import { errorMessage } from '@/lib/utils/errors';
import { broadcastAlertsUpdate, getAdminClient } from '@/lib/supabase/admin';
import { isPublicSupabaseConfigured } from '@/lib/config/site';
import { MAX_BODY_BYTES, RATE_LIMITS } from '@/lib/config/rules';
import { guardPublicForm, resolvePhotoUrl } from '@/lib/api/public-form';
import { createClient as createPublicClient } from '@supabase/supabase-js';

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
    console.error('Error en GET /api/alerts:', errorMessage(error));
    return NextResponse.json(
      { error: 'Error inesperado al consultar alertas.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const form = await guardPublicForm(request, {
      schema: createAlertSchema,
      rateLimit: RATE_LIMITS.createAlert,
      maxBytes: MAX_BODY_BYTES.withPhoto,
      messages: {
        rateLimited: 'Demasiadas solicitudes desde esta conexión. Por favor espera antes de intentar nuevamente.',
        invalid: 'Datos del formulario inválidos',
      },
    });
    if (form.response) return form.response;
    const data = form.data;

    const photo = await resolvePhotoUrl(data);
    if (photo.response) return photo.response;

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
        photo_url: photo.data ?? '',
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
    console.error('Error en POST /api/alerts:', errorMessage(error));
    return NextResponse.json(
      { error: 'Ocurrió un error inesperado al procesar la alerta' },
      { status: 500 }
    );
  }
}
