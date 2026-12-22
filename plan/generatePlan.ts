export type PlanKind =
  | 'lesson'
  | 'quiz'
  | 'flashcards'
  | 'mock'
  | 'review'
  | 'rest';

export type PlanSubject = {
  subjectId: string;
  weight: number; // coefficient du concours
  mastery: number; // niveau actuel entre 0 et 1
};

export type PlanInput = {
  today: string; // AAAA-MM-JJ
  examDate: string; // AAAA-MM-JJ
  dailyMinutes: number;
  subjects: PlanSubject[];
  restWeekdays?: number[]; // 0 = dimanche ... 6 = samedi
  mockEveryDays?: number;
  mockMinutes?: number;
};

export type PlanItem = {
  date: string;
  kind: PlanKind;
  subjectId: string | null;
  durationMin: number;
};

const DAY_MS = 86400000;

function parseDay(value: string): number {
  const [y, m, d] = value.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function roundFive(minutes: number): number {
  return Math.max(5, Math.round(minutes / 5) * 5);
}

export function generatePlan(input: PlanInput): PlanItem[] {
  const start = parseDay(input.today);
  const exam = parseDay(input.examDate);
  const totalDays = Math.round((exam - start) / DAY_MS);
  if (totalDays <= 0 || input.subjects.length === 0) return [];

  const daily = Math.max(15, Math.round(input.dailyMinutes));
  const restWeekdays = input.restWeekdays ?? [0];
  const mockEvery = input.mockEveryDays ?? 7;
  const mockMinutes = input.mockMinutes ?? 120;

  // Priorité = coefficient x retard (plus on est faible, plus on travaille)
  const priority = input.subjects.map((s) => ({
    id: s.subjectId,
    value: Math.max(0.05, s.weight * (1.05 - clamp01(s.mastery))),
  }));
  const sum = priority.reduce((total, p) => total + p.value, 0);
  const credit = new Map<string, number>(priority.map((p) => [p.id, 0]));

  // Répartition proportionnelle et régulière des matières
  function pickSubject(): string {
    let best = priority[0].id;
    let bestCredit = -Infinity;
    for (const p of priority) {
      const c = (credit.get(p.id) ?? 0) + p.value / sum;
      credit.set(p.id, c);
      if (c > bestCredit) {
        bestCredit = c;
        best = p.id;
      }
    }
    credit.set(best, (credit.get(best) ?? 0) - 1);
    return best;
  }

  const items: PlanItem[] = [];
  let prevWasMock = false;

  for (let i = 0; i < totalDays; i += 1) {
    const dayMs = start + i * DAY_MS;
    const date = formatDay(dayMs);
    const daysLeft = totalDays - i;

    // Veille du concours : révision légère uniquement
    if (daysLeft === 1) {
      items.push({
        date,
        kind: 'flashcards',
        subjectId: null,
        durationMin: Math.min(20, daily),
      });
      prevWasMock = false;
      continue;
    }

    // Jour de repos hebdomadaire (sauf les 3 derniers jours)
    const weekday = new Date(dayMs).getUTCDay();
    if (daysLeft > 3 && restWeekdays.includes(weekday)) {
      items.push({ date, kind: 'rest', subjectId: null, durationMin: 0 });
      prevWasMock = false;
      continue;
    }

    // Concours blanc
    const isMock = daysLeft <= 28 && daysLeft >= 4 && daysLeft % mockEvery === 0;
    if (isMock) {
      items.push({ date, kind: 'mock', subjectId: null, durationMin: mockMinutes });
      prevWasMock = true;
      continue;
    }

    const consolidation = daysLeft <= 21;
    const flashMin = daily >= 40 ? roundFive(daily * 0.15) : 0;
    const main = daily - flashMin;
    const subject = pickSubject();

    if (!consolidation && !prevWasMock) {
      const lessonMin = roundFive(main * 0.6);
      const quizMin = Math.max(5, main - lessonMin);
      items.push({ date, kind: 'lesson', subjectId: subject, durationMin: lessonMin });
      items.push({ date, kind: 'quiz', subjectId: subject, durationMin: quizMin });
    } else {
      // Après un concours blanc ou en phase finale : exercices + analyse des erreurs
      const quizMin = roundFive(main * 0.5);
      const reviewMin = Math.max(5, main - quizMin);
      items.push({ date, kind: 'quiz', subjectId: subject, durationMin: quizMin });
      items.push({ date, kind: 'review', subjectId: null, durationMin: reviewMin });
    }

    if (flashMin > 0) {
      items.push({ date, kind: 'flashcards', subjectId: null, durationMin: flashMin });
    }
    prevWasMock = false;
  }

  return items;
                                                     }
