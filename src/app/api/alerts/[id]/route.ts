import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { broadcastAlertsUpdate, getAdminClient } from '@/lib/supabase/admin';
import { updateAlertStatusSchema } from '@/lib/validations/alert';
import { errorMessage } from '@/lib/utils/errors';
import { verifyManageToken } from '@/lib/utils/security';
import { isUuid } from '@/lib/utils/uuid';
import { RATE_LIMITS } from '@/lib/config/rules';
import { enforceRateLimit, enforceReadLimit, jsonError, requireDatabase } from '@/lib/api/public-form';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const limited = await enforceReadLimit(request);
    if (limited) return limited;

    const { id: alertId } = await params;
    if (!isUuid(alertId)) return jsonError('ID de alerta inválido', 400);

    const unavailable = requireDatabase();
    if (unavailable) return unavailable;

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
    console.error('Error en GET /api/alerts/[id]:', errorMessage(err));
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const limited = await enforceRateLimit(
      request,
      RATE_LIMITS.updateAlert,
      'Demasiados intentos. Por favor espera unos minutos.'
    );
    if (limited) return limited;

    const { id: alertId } = await params;
    const body = await request.json();

    const parseResult = updateAlertStatusSchema.safeParse({
      ...body,
      alertId,
    });

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Parámetros inválidos', details: z.flattenError(parseResult.error).fieldErrors },
        { status: 400 }
      );
    }

    const unavailable = requireDatabase();
    if (unavailable) return unavailable;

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
    console.error('Error en PATCH /api/alerts/[id]:', errorMessage(err));
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}
