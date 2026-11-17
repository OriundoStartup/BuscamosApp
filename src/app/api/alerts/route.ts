import { NextRequest, NextResponse } from 'next/server';
import { createAlertSchema } from '@/lib/validations/alert';
import { verifyTurnstileToken } from '@/lib/utils/turnstile';
import { checkRateLimit, generateManageToken, hashManageToken } from '@/lib/utils/security';
import { getAdminClient, uploadImageToStorage } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    // 1. Límite de tasa por IP (máximo 5 alertas por hora por IP)
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    const rateLimit = checkRateLimit(ip, 5, 3600);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiadas solicitudes desde esta conexión. Por favor espera antes de intentar nuevamente.' },
        { status: 429 }
      );
    }

    // 2. Parseo y validación de esquema con Zod
    const body = await request.json();
    const validationResult = createAlertSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Datos del formulario inválidos', details: validationResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // 3. Validación de Cloudflare Turnstile
    const turnstileResult = await verifyTurnstileToken(data.turnstileToken, ip);
    if (!turnstileResult.success) {
      return NextResponse.json(
        { error: 'Verificación de seguridad fallida. Por favor recarga e intenta de nuevo.' },
        { status: 403 }
      );
    }

    // 4. Procesamiento y subida de fotografía
    let finalPhotoUrl = data.photoUrl || '';
    if (data.photoBase64) {
      try {
        finalPhotoUrl = await uploadImageToStorage(data.photoBase64);
      } catch (storageErr) {
        console.error('Error al subir foto:', storageErr);
        // Si no se pudo subir a Supabase en modo local mock, usar fallback
        finalPhotoUrl = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80';
      }
    }

    if (!finalPhotoUrl) {
      finalPhotoUrl = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80';
    }

    // 5. Generación del token de gestión secreto
    const rawManageToken = generateManageToken();
    const tokenHash = hashManageToken(rawManageToken);

    // 6. Inserción segura con service_role en Supabase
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
        lat: data.lat || null,
        lng: data.lng || null,
        last_seen_date: new Date(data.lastSeenDate).toISOString(),
        photo_url: finalPhotoUrl,
        contact_phone: data.contactPhone,
        manage_token_hash: tokenHash,
        status: 'active',
        is_hidden: false,
      })
      .select('id, created_at')
      .single();

    if (insertError) {
      console.error('Error insertando alerta en BD:', insertError);
      return NextResponse.json(
        { error: 'Error interno al registrar la alerta en la base de datos' },
        { status: 500 }
      );
    }

    // 7. Retornar ID de alerta y token de gestión (única vez)
    return NextResponse.json({
      success: true,
      alertId: inserted.id,
      manageToken: rawManageToken,
      message: 'Alerta publicada con éxito',
    });
  } catch (error) {
    console.error('Error en POST /api/alerts:', error);
    return NextResponse.json(
      { error: 'Ocurrió un error inesperado al procesar la alerta' },
      { status: 500 }
    );
  }
}

