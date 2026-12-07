import type { SQLiteDatabase } from 'expo-sqlite';
import type { ExamCategory } from '../../data/types';
import type { Lang } from '../../i18n';
import { localized } from '../../db/helpers';
import { listPapers, type PaperItem } from '../../db/repositories';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { todayLocal } from '../onboarding/repository';
import {
  editionPhase,
  pickCurrentEdition,
  upcomingDeadlines,
  type DeadlineKind,
  type EditionDates,
  type Phase,
} from './deadlines';

// ---------- Pays ----------
export type CatalogCountry = {
  id: string;
  iso2: string;
  name: string;
  pilot: boolean;
  examCount: number;
};

type CountryRow = { id: string; iso2: string; name_i18n: string; pilot: number; n: number };

// Pays avec concours d'abord, puis pays pilotes, puis ordre alphabétique
export async function listCatalogCountries(db: SQLiteDatabase, lang: Lang): Promise<CatalogCountry[]> {
  const rows = await db.getAllAsync<CountryRow>(
    `SELECT c.id, c.iso2, c.name_i18n, c.pilot,
            (SELECT COUNT(*) FROM exams e WHERE e.country_id = c.id AND e.active = 1) AS n
     FROM countries c WHERE c.active = 1`,
  );
  return rows
    .map((r) => ({
      id: r.id,
      iso2: r.iso2,
      name: localized(r.name_i18n, lang),
      pilot: r.pilot === 1,
      examCount: r.n,
    }))
    .sort((a, b) => {
      if ((a.examCount > 0) !== (b.examCount > 0)) return a.examCount > 0 ? -1 : 1;
      if (a.pilot !== b.pilot) return a.pilot ? -1 : 1;
      return a.name.localeCompare(b.name, lang);
    });
}

// ---------- Sessions ----------
export type EditionItem = EditionDates & {
  id: string;
  feeAmount: number | null;
  feeCurrency: string | null;
  places: number | null;
  sourceUrl: string | null;
  phase: Phase;
};

type EditionRow = {
  id: string;
  exam_id: string;
  year: number;
  registration_open: string | null;
  registration_close: string | null;
  exam_date: string | null;
  fee_amount: number | null;
  fee_currency: string | null;
  places: number | null;
  source_url: string | null;
};

function toEdition(r: EditionRow, today: string): EditionItem {
  const dates: EditionDates = {
    year: r.year,
    registrationOpen: r.registration_open,
    registrationClose: r.registration_close,
    examDate: r.exam_date,
  };
  return {
    ...dates,
    id: r.id,
    feeAmount: r.fee_amount,
    feeCurrency: r.fee_currency,
    places: r.places,
    sourceUrl: r.source_url,
    phase: editionPhase(dates, today),
  };
}

const EDITION_COLUMNS =
  'id, exam_id, year, registration_open, registration_close, exam_date, fee_amount, fee_currency, places, source_url';

// ---------- Liste des concours d'un pays ----------
export type CatalogExam = {
  id: string;
  code: string;
  name: string;
  category: ExamCategory;
  institution: string;
  isExample: boolean;
  verified: boolean;
  phase: Phase;
  phaseDate: string | null; // date à afficher selon la phase
  subscribed: boolean;
};

type ExamRow = {
  id: string;
  code: string;
  name_i18n: string;
  category: string;
  institution: string | null;
  verified: number;
};

function phaseDate(edition: EditionItem | null): string | null {
  if (!edition) return null;
  if (edition.phase === 'upcoming') return edition.registrationOpen;
  if (edition.phase === 'open' || edition.phase === 'closing_soon') return edition.registrationClose;
  if (edition.phase === 'closed' || edition.phase === 'passed') return edition.examDate;
  return null;
}

async function currentUserId(db: SQLiteDatabase): Promise<string | null> {
  return getSetting(db, 'current_user_id');
}

export async function listCatalogExams(
  db: SQLiteDatabase,
  countryId: string,
  lang: Lang,
): Promise<CatalogExam[]> {
  const today = todayLocal();
  const exams = await db.getAllAsync<ExamRow>(
    'SELECT id, code, name_i18n, category, institution, verified FROM exams WHERE country_id = ? AND active = 1',
    [countryId],
  );
  const editions = await db.getAllAsync<EditionRow>(
    `SELECT ${EDITION_COLUMNS} FROM exam_editions
     WHERE exam_id IN (SELECT id FROM exams WHERE country_id = ?)`,
    [countryId],
  );
  const userId = await currentUserId(db);
  const alerts = userId
    ? await db.getAllAsync<{ exam_id: string }>('SELECT exam_id FROM exam_alerts WHERE user_id = ?', [userId])
    : [];
  const subscribed = new Set(alerts.map((a) => a.exam_id));

  return exams
    .map((e) => {
      const list = editions.filter((r) => r.exam_id === e.id).map((r) => toEdition(r, today));
      const current = pickCurrentEdition(list, today);
      return {
        id: e.id,
        code: e.code,
        name: localized(e.name_i18n, lang),
        category: e.category as ExamCategory,
        institution: e.institution ?? '',
        isExample: e.code.startsWith('DEMO-'),
        verified: e.verified === 1,
        phase: current ? current.phase : ('unknown' as Phase),
        phaseDate: phaseDate(current),
        subscribed: subscribed.has(e.id),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

// ---------- Fiche concours ----------
export type ExamSheet = {
  id: string;
  countryId: string;
  name: string;
  institution: string;
  description: string;
  officialSite: string | null;
  category: ExamCategory;
  isExample: boolean;
  verified: boolean;
  editions: EditionItem[];
  current: EditionItem | null;
  conditions: string[];
  documents: string[];
  papers: PaperItem[];
  subscribed: boolean;
};

type SheetRow = {
  id: string;
  country_id: string;
  code: string;
  name_i18n: string;
  category: string;
  institution: string | null;
  description_i18n: string | null;
  official_site: string | null;
  verified: number;
};

export async function loadExamSheet(
  db: SQLiteDatabase,
  examId: string,
  lang: Lang,
): Promise<ExamSheet | null> {
  const e = await db.getFirstAsync<SheetRow>(
    `SELECT id, country_id, code, name_i18n, category, institution, description_i18n, official_site, verified
     FROM exams WHERE id = ? AND active = 1`,
    [examId],
  );
  if (!e) return null;

  const today = todayLocal();
  const editionRows = await db.getAllAsync<EditionRow>(
    `SELECT ${EDITION_COLUMNS} FROM exam_editions WHERE exam_id = ? ORDER BY year DESC`,
    [examId],
  );
  const editions = editionRows.map((r) => toEdition(r, today));

  const reqs = await db.getAllAsync<{ kind: string; text_i18n: string }>(
    'SELECT kind, text_i18n FROM exam_requirements WHERE exam_id = ? ORDER BY kind, position',
    [examId],
  );
  const userId = await currentUserId(db);
  const alert = userId
    ? await db.getFirstAsync<{ exam_id: string }>(
        'SELECT exam_id FROM exam_alerts WHERE user_id = ? AND exam_id = ?',
        [userId, examId],
      )
    : null;

  return {
    id: e.id,
    countryId: e.country_id,
    name: localized(e.name_i18n, lang),
    institution: e.institution ?? '',
    description: localized(e.description_i18n, lang),
    officialSite: e.official_site,
    category: e.category as ExamCategory,
    isExample: e.code.startsWith('DEMO-'),
    verified: e.verified === 1,
    editions,
    current: pickCurrentEdition(editions, today),
    conditions: reqs.filter((r) => r.kind === 'condition').map((r) => localized(r.text_i18n, lang)),
    documents: reqs.filter((r) => r.kind === 'document').map((r) => localized(r.text_i18n, lang)),
    papers: await listPapers(db, examId, lang),
    subscribed: alert !== null,
  };
}

// ---------- Alertes ----------
export async function setExamAlert(db: SQLiteDatabase, examId: string, on: boolean): Promise<void> {
  const userId = await currentUserId(db);
  if (!userId) throw new Error('no_user');
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    if (on) {
      await db.runAsync(
        'INSERT OR IGNORE INTO exam_alerts (user_id, exam_id, created_at) VALUES (?, ?, ?)',
        [userId, examId, now],
      );
      await enqueueChange(db, 'exam_alerts', `${userId}:${examId}`, 'upsert', { user_id: userId, exam_id: examId, created_at: now }, now);
    } else {
      await db.runAsync('DELETE FROM exam_alerts WHERE user_id = ? AND exam_id = ?', [userId, examId]);
      await enqueueChange(db, 'exam_alerts', `${userId}:${examId}`, 'delete', null, now);
    }
  });
}

// ---------- Dates à venir (concours en alerte + concours visés) ----------
export type DeadlineItem = {
  examId: string;
  examName: string;
  isExample: boolean;
  kind: DeadlineKind;
  date: string;
  daysLeft: number;
};

export async function loadUpcomingDeadlines(
  db: SQLiteDatabase,
  lang: Lang,
  horizonDays: number = 90,
): Promise<DeadlineItem[]> {
  const userId = await currentUserId(db);
  if (!userId) return [];
  const today = todayLocal();

  const watched = await db.getAllAsync<{ id: string; code: string; name_i18n: string }>(
    `SELECT e.id, e.code, e.name_i18n FROM exams e
     WHERE e.id IN (SELECT exam_id FROM exam_alerts WHERE user_id = ?)
        OR e.id IN (SELECT exam_id FROM user_goals WHERE user_id = ? AND status IN ('active','paused'))`,
    [userId, userId],
  );
  if (watched.length === 0) return [];

  const rows = await db.getAllAsync<EditionRow>(
    `SELECT ${EDITION_COLUMNS} FROM exam_editions
     WHERE exam_id IN (
       SELECT exam_id FROM exam_alerts WHERE user_id = ?
       UNION SELECT exam_id FROM user_goals WHERE user_id = ? AND status IN ('active','paused'))`,
    [userId, userId],
  );

  const deadlines = upcomingDeadlines(
    watched.map((w) => ({
      examId: w.id,
      editions: rows.filter((r) => r.exam_id === w.id).map((r) => toEdition(r, today)),
    })),
    today,
    horizonDays,
  );
  const byId = new Map(watched.map((w) => [w.id, w]));
  return deadlines.map((d) => {
    const w = byId.get(d.examId)!;
    return {
      ...d,
      examName: localized(w.name_i18n, lang),
      isExample: w.code.startsWith('DEMO-'),
    };
  });
}
