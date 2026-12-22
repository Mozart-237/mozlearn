// Lot b1 : accompagnement administratif (checklist du dossier) et préparation du jour J (fonctions pures).
import { addDays, daysBetween } from '../catalog/deadlines';

export type ChecklistItem = { key: string; label: string; done: boolean };

/** Checklist du dossier à partir des pièces publiées de la fiche (jamais de pièce inventée). */
export function dossierChecklist(documents: string[]): { key: string; label: string }[] {
  return documents.map((label, i) => ({ key: `doc${i}`, label }));
}

export function progress(items: { done: boolean }[]): number {
  return items.length === 0 ? 0 : Math.round((items.filter((i) => i.done).length / items.length) * 100);
}

/** Points de la veille : conseils généraux, à confirmer sur la convocation officielle. */
export const EVE_ITEMS = ['convocation', 'id', 'center', 'route', 'sleep', 'material'] as const;
export type EveItem = (typeof EVE_ITEMS)[number];

export type WeekDay = { date: string; offset: number; focus: 'review' | 'mock' | 'weak' | 'light' | 'rest' | 'exam' };

/** Planning des 7 derniers jours (J-7 à J) : proposition générique, modifiable. */
export function lastWeekPlan(examDate: string, today: string): WeekDay[] {
  const focus: WeekDay['focus'][] = ['review', 'mock', 'weak', 'mock', 'light', 'rest', 'exam'];
  const days: WeekDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const offset = 6 - i;
    const date = addDays(examDate, -offset);
    days.push({ date, offset, focus: focus[i] });
  }
  return days.filter((d) => daysBetween(today, d.date) >= 0);
}
