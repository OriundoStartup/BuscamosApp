import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { errorMessage } from '@/lib/utils/errors';
import { deletePhotosFromStorage, getAdminClient } from '@/lib/supabase/admin';
import { SITE_CONFIG, isAdminSupabaseConfigured } from '@/lib/config/site';

/**
 * POST /api/cron/cleanup:
 * 1) Elimina físicamente las fotografías en Supabase Storage de registros a anonimizar.
 * 2) Ejecuta expiración y anonimización en PostgreSQL (`cleanup_expired_alerts`).
 * Protegido por cabecera `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || cronSecret.length < 16) {
    return NextResponse.json(
      { error: 'CRON_SECRET no está configurado.' },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get('authorization') || '';
  const expected = `Bearer ${cronSecret}`;
  const a = Buffer.from(authHeader, 'utf8');
  const b = Buffer.from(expected, 'utf8');

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  if (!isAdminSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase no configurado.' }, { status: 503 });
  }

  try {
    const admin = getAdminClient();
    const cutoffIso = new Date(
      Date.now() - SITE_CONFIG.retentionDays * 24 * 60 * 60 * 1000
    ).toISOString();

    // Recolectar URLs de fotos de alertas y reportes que serán anonimizados
    const [{ data: alertsToClean }, { data: foundToClean }] = await Promise.all([
      admin
        .from('missing_alerts')
        .select('photo_url')
        .in('status', ['found', 'closed'])
        .is('anonymized_at', null)
        .lte('updated_at', cutoffIso),
      admin
        .from('found_reports')
        .select('photo_url')
        .eq('status', 'resolved')
        .is('anonymized_at', null)
        .lte('created_at', cutoffIso),
    ]);

    const photoUrls = [
      ...(alertsToClean || []).map((r) => r.photo_url as string | null),
      ...(foundToClean || []).map((r) => r.photo_url as string | null),
    ].filter(Boolean);

    const deletedPhotos = await deletePhotosFromStorage(photoUrls);

    const { data, error } = await admin.rpc('cleanup_expired_alerts', {
      p_retention_days: SITE_CONFIG.retentionDays,
    });

    if (error) {
      console.error('Error ejecutando cleanup_expired_alerts:', error.message);
      return NextResponse.json({ error: 'Error ejecutando limpieza.' }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      deletedPhotos,
      result: data,
    });
  } catch (err) {
    console.error('Error en POST /api/cron/cleanup:', errorMessage(err));
    return NextResponse.json({ error: 'Error inesperado.' }, { status: 500 });
  }
}
