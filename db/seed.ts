import type { SQLiteDatabase } from 'expo-sqlite';
import { COUNTRIES, DEMO_COUNTRY } from '../data/seed/countries';
import { DEMO_EXAMS } from '../data/seed/exams';
import { SUBJECTS } from '../data/seed/subjects';
import { getSetting, setSetting } from './settings';
import { seedCatalog } from './seedCatalog';
import { seedContent } from './seedContent';
import { moduleSeeds } from './modules';
import { crumb } from './crumb';

// À augmenter chaque fois que les données de départ changent
export const SEED_VERSION = 4;

const DEMO_DESCRIPTION = JSON.stringify({
  fr: 'Concours fictif servant à tester l’application. Ne correspond à aucun concours réel.',
  en: 'Fictional exam used to test the app. It does not match any real exam.',
  ar: 'مسابقة وهمية لاختبار التطبيق، ولا تطابق أي مسابقة حقيقية.',
  pt: 'Concurso fictício para testar a aplicação. Não corresponde a nenhum concurso real.',
});

export function countryId(iso2: string): string {
  return `c_${iso2}`;
}

export function subjectId(code: string): string {
  return `s_${code}`;
}

export async function seedIfNeeded(db: SQLiteDatabase): Promise<void> {
  crumb('seed:core');
  await seedCore(db);
  for (const seed of moduleSeeds()) {
    const key = `seed_${seed.id}`;
    if (Number((await getSetting(db, key)) ?? 0) >= seed.version) continue;
    crumb(`seed:${seed.id}`);
    await db.withTransactionAsync(async () => {
      await seed.run(db, Date.now());
      await setSetting(db, key, String(seed.version));
    });
  }
}

async function seedCore(db: SQLiteDatabase): Promise<void> {
  const current = Number((await getSetting(db, 'seed_version')) ?? 0);
  if (current >= SEED_VERSION) return;

  const now = Date.now();

  await db.withTransactionAsync(async () => {
    // Pays
    for (const c of [DEMO_COUNTRY, ...COUNTRIES]) {
      await db.runAsync(
        `INSERT INTO countries (id, iso2, name_i18n, default_lang, phone_code, active, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET
           name_i18n = excluded.name_i18n,
           default_lang = excluded.default_lang,
           phone_code = excluded.phone_code,
           updated_at = excluded.updated_at`,
        [
          countryId(c.iso2),
          c.iso2,
          JSON.stringify({ fr: c.fr, en: c.en }),
          c.lang,
          c.phone,
          now,
        ],
      );
    }

    // Matières
    for (let i = 0; i < SUBJECTS.length; i += 1) {
      const s = SUBJECTS[i];
      await db.runAsync(
        `INSERT INTO subjects (id, code, name_i18n, icon, color, position, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name_i18n = excluded.name_i18n,
           icon = excluded.icon,
           color = excluded.color,
           position = excluded.position,
           updated_at = excluded.updated_at`,
        [subjectId(s.code), s.code, JSON.stringify(s.name), s.icon, s.color, i, now],
      );
    }

    // Concours d'exemple (rattachés au pays de démonstration)
    for (const exam of DEMO_EXAMS) {
      const examId = `e_ZZ_${exam.code}`;
      await db.runAsync(
        `INSERT INTO exams (id, country_id, code, name_i18n, category, description_i18n, active, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET
           name_i18n = excluded.name_i18n,
           category = excluded.category,
           description_i18n = excluded.description_i18n,
           updated_at = excluded.updated_at`,
        [
          examId,
          countryId('ZZ'),
          exam.code,
          JSON.stringify(exam.name),
          exam.category,
          DEMO_DESCRIPTION,
          now,
        ],
      );

      for (const paper of exam.papers) {
        const subject = SUBJECTS.find((s) => s.code === paper.subject);
        if (!subject) continue;
        await db.runAsync(
          `INSERT INTO exam_papers
             (id, exam_id, subject_id, name_i18n, coefficient, duration_min, format, max_score, negative_marking, eliminatory, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
           ON CONFLICT(id) DO UPDATE SET
             coefficient = excluded.coefficient,
             duration_min = excluded.duration_min,
             format = excluded.format,
             max_score = excluded.max_score,
             negative_marking = excluded.negative_marking,
             updated_at = excluded.updated_at`,
          [
            `p_${examId}_${paper.subject}`,
            examId,
            subjectId(paper.subject),
            JSON.stringify(subject.name),
            paper.coefficient,
            paper.durationMin,
            paper.format,
            paper.maxScore,
            paper.negativeMarking,
            now,
          ],
        );
      }
    }

    await seedCatalog(db, now);
    await seedContent(db, now);

    await setSetting(db, 'seed_version', String(SEED_VERSION));
  });
                         }
