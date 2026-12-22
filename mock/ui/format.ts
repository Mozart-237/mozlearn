import type { MockOutcome } from '../rules';

// Libellés de durée lisibles : 4 h, 1 h 30, 45 min
export function durationLabel(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

export function fmtDate(ms: number, lang: string): string {
  try {
    return new Date(ms).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

export type Verdict = 'eliminated' | 'passed' | 'below' | 'partial';
export function verdictOf(o: MockOutcome): Verdict {
  if (o.eliminations.length > 0) return 'eliminated';
  if (!o.complete) return 'partial';
  return o.admissible ? 'passed' : 'below';
}
