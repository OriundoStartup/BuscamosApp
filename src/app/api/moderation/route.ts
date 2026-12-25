import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { broadcastAlertsUpdate, getAdminClient } from '@/lib/supabase/admin';
import { isAdminSupabaseConfigured, isPublicSupabaseConfigured } from '@/lib/config/site';
import { REPORT_TARGET_TABLES } from '@/lib/config/rules';
import { errorMessage } from '@/lib/utils/errors';
import type { ReportTargetType } from '@/lib/types/database';

const moderationActionSchema = z.object({
  reportId: z.guid('ID de denuncia inválido'),
  action: z.enum(['hide', 'dismiss']),
});

async function requireModerator(): Promise<
  | { error: NextResponse }
  | { admin: ReturnType<typeof getAdminClient>; profile: { role: string; full_name: string } }
> {
  if (!isPublicSupabaseConfigured() || !isAdminSupabaseConfigured()) {
    return { error: NextResponse.json({ error: 'Supabase no está configurado.' }, { status: 503 }) };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: NextResponse.json({ error: 'No autenticado.' }, { status: 401 }) };
  }

  const admin = getAdminClient();
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('role, full_name')
    .eq('id', user.id)
    .single();

  if (profileError || !profile || profile.role !== 'moderator') {
    return { error: NextResponse.json({ error: 'Acceso restringido a moderadores.' }, { status: 403 }) };
  }

  return { admin, profile };
}

export async function GET() {
  const auth = await requireModerator();
  if ('error' in auth) return auth.error;

  const { data, error } = await auth.admin
    .from('content_reports')
    .select('id, target_type, target_id, reason, details, status, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    console.error('Error listando denuncias:', error.message);
    return NextResponse.json({ error: 'Error al cargar denuncias.' }, { status: 500 });
  }

  return NextResponse.json({
    reports: data || [],
    moderator: { name: auth.profile.full_name },
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireModerator();
  if ('error' in auth) return auth.error;

  try {
    const body = await request.json();
    const parsed = moderationActionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Solicitud de moderación inválida', details: z.flattenError(parsed.error).fieldErrors },
        { status: 400 }
      );
    }

    const { reportId, action } = parsed.data;

    const { data: report, error: reportError } = await auth.admin
      .from('content_reports')
      .select('id, target_type, target_id, status')
      .eq('id', reportId)
      .single();

    if (reportError || !report) {
      return NextResponse.json({ error: 'Denuncia no encontrada.' }, { status: 404 });
    }

    if (action === 'hide') {
      const { error: hideError } = await auth.admin
        .from(REPORT_TARGET_TABLES[report.target_type as ReportTargetType])
        .update({ is_hidden: true })
        .eq('id', report.target_id);

      if (hideError) {
        return NextResponse.json({ error: 'No se pudo ocultar el contenido.' }, { status: 500 });
      }

      await auth.admin
        .from('content_reports')
        .update({ status: 'reviewed' })
        .eq('id', reportId);

      if (report.target_type === 'missing_alert') {
        await broadcastAlertsUpdate('alert_hidden');
      }

      return NextResponse.json({
        success: true,
        status: 'reviewed',
        message: 'Publicación ocultada de la vista pública.',
      });
    }

    await auth.admin
      .from('content_reports')
      .update({ status: 'dismissed' })
      .eq('id', reportId);

    return NextResponse.json({
      success: true,
      status: 'dismissed',
      message: 'Denuncia desestimada.',
    });
  } catch (err) {
    console.error('Error en PATCH /api/moderation:', errorMessage(err));
    return NextResponse.json({ error: 'Error del servidor.' }, { status: 500 });
  }
}
