import { NextRequest, NextResponse } from 'next/server';
import { broadcastAlertsUpdate, getAdminClient } from '@/lib/supabase/admin';
import { updateAlertStatusSchema } from '@/lib/validations/alert';
import {
  checkRateLimit,
  getClientIp,
  verifyManageToken,
} from '@/lib/utils/security';
import { isAdminSupabaseConfigured } from '@/lib/config/site';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const alertId = params.id;
    if (!UUID_REGEX.test(alertId)) {
      return NextResponse.json({ error: 'ID de alerta inválido' }, { status: 400 });
    }

    if (!isAdminSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Base de datos no configurada' },
        { status: 503 }
      );
    }

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('missing_alerts_public')
      .select('*')
      .eq('id', alertId)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: 'Alerta no encontrada o no disponible públicamente' },
        { status: 404 }
      );
    }

    return NextResponse.json({ alert: data });
  } catch (err) {
    console.error('Error en GET /api/alerts/[id]:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ip = getClientIp(request.headers);
    const rateLimit = checkRateLimit(`patch_alert_${ip}`, 10, 300);
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Demasiados intentos. Por favor espera unos minutos.' },
        { status: 429 }
      );
    }

    const alertId = params.id;
    const body = await request.json();

    const parseResult = updateAlertStatusSchema.safeParse({
      ...body,
      alertId,
    });

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Parámetros inválidos', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    if (!isAdminSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Base de datos no configurada' },
        { status: 503 }
      );
    }

    const { token, status } = parseResult.data;
    const admin = getAdminClient();

    const { data: existing, error: fetchError } = await admin
      .from('missing_alerts')
      .select('id, status, manage_token_hash, anonymized_at')
      .eq('id', alertId)
      .single();

    if (fetchError || !existing || existing.anonymized_at) {
      return NextResponse.json(
        { error: 'Alerta no encontrada' },
        { status: 404 }
      );
    }

    if (!verifyManageToken(token, existing.manage_token_hash)) {
      return NextResponse.json(
        { error: 'Token de gestión no válido' },
        { status: 403 }
      );
    }

    if (existing.status === 'closed') {
      return NextResponse.json(
        { error: 'Esta alerta ya está cerrada' },
        { status: 409 }
      );
    }

    const { data: updated, error: updateError } = await admin
      .from('missing_alerts')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', alertId)
      .select('id, status')
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: 'No se pudo actualizar el estado de la alerta' },
        { status: 500 }
      );
    }

    await broadcastAlertsUpdate('alert_updated');

    return NextResponse.json({
      success: true,
      status: updated.status,
      message: status === 'found' ? '¡Marcado como encontrado exitosamente!' : 'Alerta cerrada.',
    });
  } catch (err) {
    console.error('Error en PATCH /api/alerts/[id]:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}
