import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { errorMessage } from '@/lib/utils/errors';
import { deletePhotosFromStorage, getAdminClient } from '@/lib/supabase/admin';
import { SITE_CONFIG, isAdminSupabaseConfigured } from '@/lib/config/site';

const PHOTO_PAGE_SIZE = 500;
/** Cubre los registros que vencen entre la consulta de fotos y la anonimización, y el desfase de reloj con la BD. */
const CLOCK_MARGIN_MS = 5 * 60 * 1000;

type PhotoPage = PromiseLike<{
  data: { photo_url: string | null }[] | null;
  error: { message: string } | null;
}>;

/** Borra las fotos página a página. Lanza ante cualquier fallo, para no anonimizar sin haberlas borrado. */
async function deletePhotos(fetchPage: (from: number, to: number) => PhotoPage): Promise<number> {
  let deleted = 0;
  for (let from = 0; ; from += PHOTO_PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PHOTO_PAGE_SIZE - 1);
    if (error) throw new Error(`No se pudieron consultar las fotos: ${error.message}`);
    const rows = data ?? [];
    deleted += await deletePhotosFromStorage(rows.map((row) => row.photo_url));
    if (rows.length < PHOTO_PAGE_SIZE) return deleted;
  }
}

/**
 * POST /api/cron/cleanup:
 * 1) Elimina físicamente las fotografías en Supabase Storage de registros a anonimizar.
 *    Si falla se detiene: anonimizar borra el enlace a la foto y ya no se podría localizar.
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
    const now = Date.now() + CLOCK_MARGIN_MS;
    const nowIso = new Date(now).toISOString();
    const cutoffIso = new Date(now - SITE_CONFIG.retentionDays * 24 * 60 * 60 * 1000).toISOString();

    const deletedAlertPhotos = await deletePhotos((from, to) =>
      admin
        .from('missing_alerts')
        .select('photo_url')
        .in('status', ['found', 'closed'])
        .is('anonymized_at', null)
        .lte('updated_at', cutoffIso)
        .order('id')
        .range(from, to)
    );

    // Incluye los pendientes vencidos: cleanup_expired_alerts los resuelve y anonimiza en la misma ejecución
    const deletedFoundPhotos = await deletePhotos((from, to) =>
      admin
        .from('found_reports')
        .select('photo_url')
        .or(`status.eq.resolved,and(status.eq.pending,expires_at.lte."${nowIso}")`)
        .is('anonymized_at', null)
        .lte('created_at', cutoffIso)
        .order('id')
        .range(from, to)
    );

    const { data, error } = await admin.rpc('cleanup_expired_alerts', {
      p_retention_days: SITE_CONFIG.retentionDays,
    });

    if (error) {
      console.error('Error ejecutando cleanup_expired_alerts:', error.message);
      return NextResponse.json({ error: 'Error ejecutando limpieza.' }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      deletedPhotos: deletedAlertPhotos + deletedFoundPhotos,
      result: data,
    });
  } catch (err) {
    console.error('Error en POST /api/cron/cleanup:', errorMessage(err));
    return NextResponse.json({ error: 'Error inesperado.' }, { status: 500 });
  }
}
