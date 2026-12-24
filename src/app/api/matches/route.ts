import { NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { isAdminSupabaseConfigured } from '@/lib/config/site';
import type { FoundReport, MissingAlertPublic } from '@/lib/types/database';

interface MatchPair {
  alert: MissingAlertPublic;
  report: FoundReport;
  score: number;
  reason: string;
}

/**
 * GET /api/matches: Cruza alertas activas y reportes pendientes desde vistas públicas sanitizadas.
 */
export async function GET() {
  try {
    if (!isAdminSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Base de datos no configurada.', matches: [] },
        { status: 503 }
      );
    }

    const admin = getAdminClient();

    const [{ data: alerts, error: alertsErr }, { data: reports, error: reportsErr }] =
      await Promise.all([
        admin
          .from('missing_alerts_public')
          .select('*')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(100),
        admin
          .from('found_reports_public')
          .select('*')
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(100),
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
      for (const report of (reports || []) as FoundReport[]) {
        if (alert.comuna.toLowerCase() !== report.comuna.toLowerCase()) {
          continue;
        }

        let score = 50;
        const reasons: string[] = [`Misma comuna (${alert.comuna})`];

        if (typeof report.estimated_age === 'number') {
          const ageDiff = Math.abs(alert.age - report.estimated_age);
          if (ageDiff <= 5) {
            score += 30;
            reasons.push('edad muy cercana');
          } else if (ageDiff <= 10) {
            score += 20;
            reasons.push('rango de edad compatible');
          } else {
            continue;
          }
        }

        const alertTime = new Date(alert.last_seen_date).getTime();
        const reportTime = new Date(report.created_at).getTime();
        const diffDays = (reportTime - alertTime) / (1000 * 60 * 60 * 24);
        if (diffDays >= -1 && diffDays <= 14) {
          score += 20;
          reasons.push('fecha compatible');
        } else if (diffDays > 14 && diffDays <= 60) {
          score += 10;
          reasons.push('dentro de los últimos 60 días');
        }

        matches.push({
          alert,
          report,
          score: Math.min(100, score),
          reason: reasons.join(', ') + '.',
        });
      }
    }

    matches.sort((a, b) => b.score - a.score);

    return NextResponse.json({ matches: matches.slice(0, 30) });
  } catch (err) {
    console.error('Error en GET /api/matches:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Error inesperado al calcular coincidencias.', matches: [] },
      { status: 500 }
    );
  }
}
