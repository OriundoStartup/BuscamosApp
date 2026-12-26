import { NextRequest, NextResponse } from 'next/server';
import { enforceReadLimit } from '@/lib/api/public-form';
import { isAdminSupabaseConfigured } from '@/lib/config/site';
import { getAdminClient } from '@/lib/supabase/admin';

/**
 * GET /api/health: Endpoint liviano para keep-alive de Supabase (evita pausa de 7 días)
 * sin exponer datos personales.
 */
export async function GET(request: NextRequest) {
  const limited = await enforceReadLimit(request);
  if (limited) return limited;

  if (!isAdminSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, database: 'unconfigured' },
      { status: 503 }
    );
  }

  try {
    const admin = getAdminClient();
    const { error } = await admin
      .from('missing_alerts_public')
      .select('id', { head: true, count: 'exact' })
      .limit(1);

    if (error) {
      return NextResponse.json(
        { ok: false, database: 'error' },
        { status: 503 }
      );
    }

    return NextResponse.json({ ok: true, database: 'reachable' });
  } catch {
    return NextResponse.json(
      { ok: false, database: 'unreachable' },
      { status: 503 }
    );
  }
}
