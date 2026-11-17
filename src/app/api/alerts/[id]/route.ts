import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { updateAlertStatusSchema } from '@/lib/validations/alert';
import { hashManageToken } from '@/lib/utils/security';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const alertId = params.id;
    const admin = getAdminClient();

    // Consulta la vista pública sanitizada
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
    console.error('Error en GET /api/alerts/[id]:', err);
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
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

    const { token, status } = parseResult.data;
    const computedHash = hashManageToken(token);

    const admin = getAdminClient();

    // Actualiza solo si el hash coincide exactamente
    const { data, error } = await admin
      .from('missing_alerts')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', alertId)
      .eq('manage_token_hash', computedHash)
      .select('id, status')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: 'Token de gestión no válido o alerta no encontrada' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      status: data.status,
      message: status === 'found' ? '¡Marcado como encontrado exitosamente!' : 'Alerta cerrada.',
    });
  } catch (err) {
    console.error('Error en PATCH /api/alerts/[id]:', err);
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}

