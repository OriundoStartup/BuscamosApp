import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { MATCHING } from '@/lib/config/rules';
import { enforceReadLimit, requireDatabase } from '@/lib/api/public-form';
import { errorMessage } from '@/lib/utils/errors';
import { evaluateMatch } from '@/lib/utils/matching';
import type { FoundReportPublic, MatchPair, MissingAlertPublic } from '@/lib/types/database';

/**
 * GET /api/matches: Cruza alertas activas y reportes pendientes desde vistas públicas sanitizadas.
 */
export async function GET(request: NextRequest) {
  try {
    const limited = await enforceReadLimit(request);
    if (limited) return limited;

    const unavailable = requireDatabase({ matches: [] });
    if (unavailable) return unavailable;

    const admin = getAdminClient();

    const [{ data: alerts, error: alertsErr }, { data: reports, error: reportsErr }] =
      await Promise.all([
        admin
          .from('missing_alerts_public')
          .select('*')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(MATCHING.candidateLimit),
        admin
          .from('found_reports_public')
          .select('*')
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(MATCHING.candidateLimit),
      ]);

    if (alertsErr || reportsErr) {
      console.error('Error consultando coincidencias:', alertsErr?.message || reportsErr?.message);
      return NextResponse.json(
        { error: 'No se pudieron calcular las coincidencias.', matches: [] },
        { status: 500 }
      );
    }

    const matches: MatchPair[] = [];

    for (const alert of (alerts || []) as MissingAlertPublic[]) {
      for (const report of (reports || []) as FoundReportPublic[]) {
        const match = evaluateMatch(alert, report);
        if (match) matches.push({ alert, report, ...match });
      }
    }

    matches.sort((a, b) => b.score - a.score);

    return NextResponse.json({ matches: matches.slice(0, MATCHING.maxResults) });
  } catch (err) {
    console.error('Error en GET /api/matches:', errorMessage(err));
    return NextResponse.json(
      { error: 'Error inesperado al calcular coincidencias.', matches: [] },
      { status: 500 }
    );
  }
}
