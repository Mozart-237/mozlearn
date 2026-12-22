import type { Messages } from '../../i18n';
import { fill, type Category, type NRow } from './logic';

export function categoryLabel(c: Messages['wp_j'], cat: Category): string {
  const m: Record<Category, string> = { study: c.cStudy, streak: c.cStreak, exam: c.cExam, wellbeing: c.cWellbeing, motivation: c.cMotivation, support: c.cSupport, system: c.cSystem };
  return m[cat];
}
/** Texte affiché : les rappels générés ici stockent une clé `j:<type>` (suit la langue courante) ; les autres lots stockent leur propre titre. */
export function renderNotification(c: Messages['wp_j'], r: NRow): { title: string; body: string } {
  let data: Record<string, unknown> = {};
  try { data = r.data ? (JSON.parse(r.data) as Record<string, unknown>) : {}; } catch { data = {}; }
  const n = typeof data.current === 'number' ? data.current : 0;
  if (r.title === 'j:study') return { title: c.tStudy, body: c.bStudy };
  if (r.title === 'j:streak') return { title: fill(c.tStreak, { n }), body: c.bStreak };
  if (r.title === 'j:motivation') return { title: fill(c.tMotivation, { n }), body: c.bMotivation };
  if (typeof data.date === 'string') return { title: r.title, body: `${fill(c.nExamLine, { d: data.date })}${data.estimate ? ` ${c.nEstimate}` : ''}` };
  return { title: r.title, body: r.body ?? '' };
}
