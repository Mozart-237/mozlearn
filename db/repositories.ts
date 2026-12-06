import type { SQLiteDatabase } from 'expo-sqlite';
import type { ExamCategory, PaperFormat } from '../data/types';
import type { Lang } from '../i18n';
import { normalizeText } from '../features/scoring/grading';
import { localized } from './helpers';

// ---------- Pays ----------
export type CountryItem = {
  id: string;
  iso2: string;
  name: string;
  defaultLang: Lang;
  phoneCode: string;
  isDemo: boolean;
};

type CountryRow = {
  id: string;
  iso2: string;
  name_i18n: string;
  default_lang: string;
  phone_code: string | null;
};

export async function listCountries(db: SQLiteDatabase, lang: Lang): Promise<CountryItem[]> {
  const rows = await db.getAllAsync<CountryRow>(
    'SELECT id, iso2, name_i18n, default_lang, phone_code FROM countries WHERE active = 1',
  );
  const items = rows.map((r) => ({
    id: r.id,
    iso2: r.iso2,
    name: localized(r.name_i18n, lang),
    defaultLang: r.default_lang as Lang,
    phoneCode: r.phone_code ?? '',
    isDemo: r.iso2 === 'ZZ',
  }));
  // Pays de démonstration en premier, puis ordre alphabétique
  return items.sort((a, b) => {
    if (a.isDemo !== b.isDemo) return a.isDemo ? -1 : 1;
    return a.name.localeCompare(b.name, lang);
  });
}

// ---------- Matières ----------
export type SubjectItem = {
  id: string;
  code: string;
  name: string;
  icon: string;
  color: string;
};

type SubjectRow = {
  id: string;
  code: string;
  name_i18n: string;
  icon: string | null;
  color: string | null;
};

export async function listSubjects(db: SQLiteDatabase, lang: Lang): Promise<SubjectItem[]> {
  const rows = await db.getAllAsync<SubjectRow>(
    'SELECT id, code, name_i18n, icon, color FROM subjects ORDER BY position',
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: localized(r.name_i18n, lang),
    icon: r.icon ?? 'book-outline',
    color: r.color ?? '#94A3B8',
  }));
}

// ---------- Concours ----------
export type ExamItem = {
  id: string;
  countryId: string;
  code: string;
  category: ExamCategory;
  name: string;
  description: string;
  isExample: boolean;
};

type ExamRow = {
  id: string;
  country_id: string;
  code: string;
  category: string;
  name_i18n: string;
  description_i18n: string | null;
};

function toExam(row: ExamRow, lang: Lang): ExamItem {
  return {
    id: row.id,
    countryId: row.country_id,
    code: row.code,
    category: row.category as ExamCategory,
    name: localized(row.name_i18n, lang),
    description: localized(row.description_i18n, lang),
    isExample: row.code.startsWith('DEMO-'),
  };
}

export async function listExams(
  db: SQLiteDatabase,
  countryId: string,
  lang: Lang,
  category?: ExamCategory,
): Promise<ExamItem[]> {
  const rows = category
    ? await db.getAllAsync<ExamRow>(
        'SELECT id, country_id, code, category, name_i18n, description_i18n FROM exams WHERE country_id = ? AND category = ? AND active = 1',
        [countryId, category],
      )
    : await db.getAllAsync<ExamRow>(
        'SELECT id, country_id, code, category, name_i18n, description_i18n FROM exams WHERE country_id = ? AND active = 1',
        [countryId],
      );
  return rows
    .map((r) => toExam(r, lang))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

// Recherche insensible aux accents et aux majuscules
export async function searchExams(
  db: SQLiteDatabase,
  countryId: string,
  lang: Lang,
  query: string,
): Promise<ExamItem[]> {
  const all = await listExams(db, countryId, lang);
  const needle = normalizeText(query);
  if (!needle) return all;
  return all.filter((e) => normalizeText(e.name).includes(needle));
}

// ---------- Épreuves d'un concours ----------
export type PaperItem = {
  id: string;
  subjectId: string | null;
  name: string;
  coefficient: number;
  durationMin: number | null;
  format: PaperFormat;
  maxScore: number;
  negativeMarking: number;
  eliminatory: boolean;
};

type PaperRow = {
  id: string;
  subject_id: string | null;
  name_i18n: string;
  coefficient: number;
  duration_min: number | null;
  format: string;
  max_score: number;
  negative_marking: number;
  eliminatory: number;
};

export async function listPapers(
  db: SQLiteDatabase,
  examId: string,
  lang: Lang,
): Promise<PaperItem[]> {
  const rows = await db.getAllAsync<PaperRow>(
    `SELECT id, subject_id, name_i18n, coefficient, duration_min, format, max_score,
            negative_marking, eliminatory
     FROM exam_papers WHERE exam_id = ? ORDER BY coefficient DESC`,
    [examId],
  );
  return rows.map((r) => ({
    id: r.id,
    subjectId: r.subject_id,
    name: localized(r.name_i18n, lang),
    coefficient: r.coefficient,
    durationMin: r.duration_min,
    format: r.format as PaperFormat,
    maxScore: r.max_score,
    negativeMarking: r.negative_marking,
    eliminatory: r.eliminatory === 1,
  }));
    }
