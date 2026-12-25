import { MATCHING } from '@/lib/config/rules';
import type { FoundReportPublic, MissingAlertPublic } from '@/lib/types/database';

type MatchableAlert = Pick<MissingAlertPublic, 'comuna' | 'age' | 'last_seen_date'>;
type MatchableReport = Pick<FoundReportPublic, 'comuna' | 'estimated_age' | 'created_at'>;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Única regla de coincidencia entre una alerta y un hallazgo: misma comuna, edad (±10 años)
 * y extravío dentro de los 60 días previos. Devuelve null si no son compatibles.
 */
export function evaluateMatch(
  alert: MatchableAlert,
  report: MatchableReport
): { score: number; reason: string } | null {
  if (alert.comuna.toLowerCase() !== report.comuna.toLowerCase()) return null;

  let score: number = MATCHING.score.sameComuna;
  const reasons = [`Misma comuna (${alert.comuna})`];

  if (typeof report.estimated_age === 'number') {
    const ageDiff = Math.abs(alert.age - report.estimated_age);
    if (ageDiff > MATCHING.maxAgeDiff) return null;
    if (ageDiff <= MATCHING.closeAgeDiff) {
      score += MATCHING.score.closeAge;
      reasons.push('edad muy cercana');
    } else {
      score += MATCHING.score.compatibleAge;
      reasons.push('rango de edad compatible');
    }
  }

  const diffDays =
    (new Date(report.created_at).getTime() - new Date(alert.last_seen_date).getTime()) / MS_PER_DAY;
  if (diffDays > MATCHING.windowDays) return null;
  if (diffDays > MATCHING.recentDays) {
    score += MATCHING.score.withinWindow;
    reasons.push(`dentro de los últimos ${MATCHING.windowDays} días`);
  } else if (diffDays >= -MATCHING.earlyToleranceDays) {
    score += MATCHING.score.recentDate;
    reasons.push('fecha compatible');
  }
  // Si la fecha de extravío es posterior al hallazgo se conserva sin puntaje: puede ser un error al escribirla.

  return { score: Math.min(MATCHING.score.max, score), reason: `${reasons.join(', ')}.` };
}
