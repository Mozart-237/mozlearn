// Accès base du lot c1 : lecteur de leçons, flashcards, annotations, cartes mentales, statistiques d'annales, réglages du lecteur.
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized, newId, parseI18n } from '../../db/helpers';
import { getSetting, setSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { detectFormat, type LessonFormat } from './plain';
import { reviewCard, pickSession, isCardDue, type CardState, type CardWithState, type Rating } from './flashcards';
import { bookmarkId, clipQuote, validateNote, type Annotation, type AnnotationKind } from './annotations';
import { chapterStats, type ChapterStat } from './annales';
import type { MindMapData } from './mindmap';

// Toutes les langues d'un champ i18n, pour l'indexation plein texte
export function localizedAll(json: string | null): string {
  const t = parseI18n(json) as Record<string, string | undefined>;
  return [...new Set(Object.values(t).filter((v): v is string => typeof v === 'string' && v.length > 0))].join(' ');
}

async function currentUser(db: SQLiteDatabase): Promise<string> {
  const id = await getSetting(db, 'current_user_id');
  if (!id) throw new Error('no_user');
  return id;
}

// ---------- Leçons ----------
export type Provenance = { by: 'ai' | 'human'; model: string | null; date: string | null; pack: string | null; packVersion: number | null };
export type MediaRef = { id: string; kind: 'image' | 'video' | 'audio' | 'pdf'; file: string; caption: string | null };
export type StudyLesson = {
  id: string; topicId: string; topicName: string; title: string; body: string; format: LessonFormat; reviewed: boolean;
  durationMin: number; provenance: Provenance | null; media: MediaRef[]; packId: string | null; prevId: string | null; nextId: string | null;
};
export type LessonRow = { id: string; title: string; topicName: string; format: LessonFormat; reviewed: boolean; durationMin: number; ai: boolean };

export function parseProvenance(json: string | null): Provenance | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as Partial<Provenance>;
    return { by: v.by === 'ai' ? 'ai' : 'human', model: v.model ?? null, date: v.date ?? null, pack: v.pack ?? null, packVersion: v.packVersion ?? null };
  } catch {
    return null;
  }
}

export async function listStudyLessons(db: SQLiteDatabase, lang: Lang): Promise<LessonRow[]> {
  const rows = await db.getAllAsync<{ id: string; title_i18n: string; name_i18n: string; format: string | null; reviewed: number; duration_min: number | null; provenance: string | null; body_i18n: string | null }>(
    `SELECT l.id, l.title_i18n, t.name_i18n, l.format, l.reviewed, l.duration_min, l.provenance, substr(l.body_i18n, 1, 400) AS body_i18n
     FROM lessons l JOIN topics t ON t.id = l.topic_id WHERE l.published = 1 ORDER BY t.position, l.position`,
  );
  return rows.map((r) => ({
    id: r.id, title: localized(r.title_i18n, lang), topicName: localized(r.name_i18n, lang),
    format: r.format === 'latex' ? 'latex' : 'richtext', reviewed: r.reviewed === 1, durationMin: r.duration_min ?? 0,
    ai: parseProvenance(r.provenance)?.by === 'ai',
  }));
}

export async function loadStudyLesson(db: SQLiteDatabase, id: string, lang: Lang): Promise<StudyLesson | null> {
  const l = await db.getFirstAsync<{
    id: string; topic_id: string; title_i18n: string; body_i18n: string | null; format: string | null; reviewed: number;
    duration_min: number | null; provenance: string | null; pack_id: string | null; position: number; topic_name: string;
  }>(
    `SELECT l.id, l.topic_id, l.title_i18n, l.body_i18n, l.format, l.reviewed, l.duration_min, l.provenance, l.pack_id, l.position, t.name_i18n AS topic_name
     FROM lessons l JOIN topics t ON t.id = l.topic_id WHERE l.id = ? AND l.published = 1`,
    [id],
  );
  if (!l) return null;
  const siblings = await db.getAllAsync<{ id: string }>('SELECT id FROM lessons WHERE topic_id = ? AND published = 1 ORDER BY position', [l.topic_id]);
  const idx = siblings.findIndex((s) => s.id === l.id);
  const media = await db.getAllAsync<MediaRef>('SELECT id, kind, file, caption FROM c1_media WHERE lesson_id = ?', [id]);
  const body = l.body_i18n ? localized(l.body_i18n, lang) : '';
  return {
    id: l.id, topicId: l.topic_id, topicName: localized(l.topic_name, lang), title: localized(l.title_i18n, lang), body,
    format: detectFormat(l.format, body), reviewed: l.reviewed === 1, durationMin: l.duration_min ?? 0,
    provenance: parseProvenance(l.provenance), media, packId: l.pack_id,
    prevId: idx > 0 ? siblings[idx - 1].id : null, nextId: idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1].id : null,
  };
}

// Résout un média de pack : null tant que le pack n'est pas téléchargé (lecture ultérieure, lot h)
export function mediaLocalPath(packLocalPath: string | null, file: string): string | null {
  if (!packLocalPath || file.includes('..') || file.startsWith('/')) return null;
  return `${packLocalPath.replace(/\/+$/, '')}/${file}`;
}
export async function resolveMedia(db: SQLiteDatabase, packId: string | null, file: string): Promise<string | null> {
  if (!packId) return null;
  const row = await db.getFirstAsync<{ local_path: string | null; status: string }>('SELECT local_path, status FROM pack_downloads WHERE pack_id = ?', [packId]);
  return row && row.status === 'ready' ? mediaLocalPath(row.local_path, file) : null;
}

// ---------- Réglages du lecteur ----------
export type ReaderPrefs = { scale: number };
export const MIN_SCALE = 0.85;
export const MAX_SCALE = 1.6;
export function clampScale(v: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(v * 20) / 20));
}
export async function loadReaderPrefs(db: SQLiteDatabase): Promise<ReaderPrefs> {
  const v = Number(await getSetting(db, 'c1_reader_scale'));
  return { scale: Number.isFinite(v) && v > 0 ? clampScale(v) : 1 };
}
export async function saveReaderScale(db: SQLiteDatabase, scale: number): Promise<void> {
  await setSetting(db, 'c1_reader_scale', String(clampScale(scale)));
}

// ---------- Flashcards ----------
export type Deck = { topicId: string; name: string; total: number; due: number; fresh: number };

type CardRow = { id: string; topic_id: string; front_i18n: string; back_i18n: string; ease: number | null; interval_days: number | null; reps: number | null; lapses: number | null; due_at: number | null; last_review_at: number | null };
const toCard = (r: CardRow, lang: Lang): CardWithState => ({
  id: r.id, topicId: r.topic_id, front: localized(r.front_i18n, lang), back: localized(r.back_i18n, lang),
  state: r.due_at === null ? null : { ease: r.ease ?? 2.5, intervalDays: r.interval_days ?? 0, reps: r.reps ?? 0, lapses: r.lapses ?? 0, dueAt: r.due_at, lastReviewAt: r.last_review_at },
});

async function cardRows(db: SQLiteDatabase, userId: string, topicId: string | null): Promise<CardRow[]> {
  return db.getAllAsync<CardRow>(
    `SELECT f.id, f.topic_id, f.front_i18n, f.back_i18n, s.ease, s.interval_days, s.reps, s.lapses, s.due_at, s.last_review_at
     FROM flashcards f LEFT JOIN c1_card_state s ON s.card_id = f.id AND s.user_id = ?
     ${topicId ? 'WHERE f.topic_id = ?' : ''} ORDER BY f.topic_id, f.id`,
    topicId ? [userId, topicId] : [userId],
  );
}

export async function listDecks(db: SQLiteDatabase, lang: Lang, now: number = Date.now()): Promise<Deck[]> {
  const userId = (await getSetting(db, 'current_user_id')) ?? '';
  const rows = await cardRows(db, userId, null);
  const names = await db.getAllAsync<{ id: string; name_i18n: string }>('SELECT id, name_i18n FROM topics');
  const nameOf = new Map(names.map((n) => [n.id, localized(n.name_i18n, lang)]));
  const decks = new Map<string, Deck>();
  for (const r of rows) {
    const d = decks.get(r.topic_id) ?? { topicId: r.topic_id, name: nameOf.get(r.topic_id) ?? r.topic_id, total: 0, due: 0, fresh: 0 };
    d.total += 1;
    if (r.due_at === null) d.fresh += 1;
    else if (r.due_at <= now) d.due += 1;
    decks.set(r.topic_id, d);
  }
  return [...decks.values()];
}

export async function loadCardSession(db: SQLiteDatabase, topicId: string | null, lang: Lang, now: number = Date.now()): Promise<CardWithState[]> {
  const userId = (await getSetting(db, 'current_user_id')) ?? '';
  return pickSession((await cardRows(db, userId, topicId)).map((r) => toCard(r, lang)), now);
}

export async function rateCard(db: SQLiteDatabase, cardId: string, rating: Rating, now: number = Date.now()): Promise<CardState> {
  const userId = await currentUser(db);
  let next!: CardState;
  await db.withTransactionAsync(async () => {
    const prev = await db.getFirstAsync<{ ease: number; interval_days: number; reps: number; lapses: number; due_at: number; last_review_at: number | null }>(
      'SELECT ease, interval_days, reps, lapses, due_at, last_review_at FROM c1_card_state WHERE user_id = ? AND card_id = ?', [userId, cardId],
    );
    const state: CardState | null = prev ? { ease: prev.ease, intervalDays: prev.interval_days, reps: prev.reps, lapses: prev.lapses, dueAt: prev.due_at, lastReviewAt: prev.last_review_at } : null;
    next = reviewCard(state, rating, now);
    await db.runAsync(
      `INSERT INTO c1_card_state (user_id, card_id, ease, interval_days, reps, lapses, due_at, last_review_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, card_id) DO UPDATE SET ease = excluded.ease, interval_days = excluded.interval_days, reps = excluded.reps,
         lapses = excluded.lapses, due_at = excluded.due_at, last_review_at = excluded.last_review_at, updated_at = excluded.updated_at`,
      [userId, cardId, next.ease, next.intervalDays, next.reps, next.lapses, next.dueAt, now, now],
    );
    const record = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c1_card_state WHERE user_id = ? AND card_id = ?', [userId, cardId]);
    if (record) await enqueueChange(db, 'c1_card_state', `${userId}:${cardId}`, 'upsert', record, now);
  });
  return next;
}
export { isCardDue };

// ---------- Annotations ----------
type AnnRow = { id: string; lesson_id: string; kind: AnnotationKind; block: number; quote: string | null; note: string | null; color: string | null; created_at: number; updated_at: number };
const toAnn = (r: AnnRow): Annotation => ({ id: r.id, lessonId: r.lesson_id, kind: r.kind, block: r.block, quote: r.quote ?? '', note: r.note, color: r.color, createdAt: r.created_at, updatedAt: r.updated_at });

async function pushAnnotation(db: SQLiteDatabase, id: string, now: number) {
  const record = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c1_annotations WHERE id = ?', [id]);
  if (record) await enqueueChange(db, 'c1_annotations', id, 'upsert', record, now);
}

export async function listLessonAnnotations(db: SQLiteDatabase, lessonId: string): Promise<Annotation[]> {
  const userId = (await getSetting(db, 'current_user_id')) ?? '';
  const rows = await db.getAllAsync<AnnRow>('SELECT * FROM c1_annotations WHERE user_id = ? AND lesson_id = ? AND deleted = 0 ORDER BY block, created_at', [userId, lessonId]);
  return rows.map(toAnn);
}

export async function addAnnotation(
  db: SQLiteDatabase, lessonId: string, kind: 'highlight' | 'note', block: number, quote: string, opts: { note?: string; color?: string } = {}, now: number = Date.now(),
): Promise<string> {
  const userId = await currentUser(db);
  if (kind === 'note') {
    const v = validateNote(opts.note ?? '');
    if (!v.ok) throw new Error(v.reason);
    opts = { ...opts, note: v.value };
  }
  const id = newId('an');
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO c1_annotations (id, user_id, lesson_id, kind, block, quote, note, color, deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [id, userId, lessonId, kind, block, clipQuote(quote), opts.note ?? null, opts.color ?? (kind === 'highlight' ? 'yellow' : null), now, now],
    );
    await pushAnnotation(db, id, now);
  });
  return id;
}

export async function updateNote(db: SQLiteDatabase, id: string, note: string, now: number = Date.now()): Promise<void> {
  const userId = await currentUser(db);
  const v = validateNote(note);
  if (!v.ok) throw new Error(v.reason);
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE c1_annotations SET note = ?, updated_at = ? WHERE id = ? AND user_id = ?', [v.value, now, id, userId]);
    await pushAnnotation(db, id, now);
  });
}

export async function removeAnnotation(db: SQLiteDatabase, id: string, now: number = Date.now()): Promise<void> {
  const userId = await currentUser(db);
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE c1_annotations SET deleted = 1, updated_at = ? WHERE id = ? AND user_id = ?', [now, id, userId]);
    await pushAnnotation(db, id, now);
  });
}

// Pose ou retire le signet d'un bloc ; renvoie true si le signet existe après l'appel
export async function toggleBookmark(db: SQLiteDatabase, lessonId: string, block: number, quote: string, now: number = Date.now()): Promise<boolean> {
  const userId = await currentUser(db);
  const id = bookmarkId(userId, lessonId, block);
  let on = false;
  await db.withTransactionAsync(async () => {
    const cur = await db.getFirstAsync<{ deleted: number }>('SELECT deleted FROM c1_annotations WHERE id = ?', [id]);
    if (cur && cur.deleted === 0) {
      await db.runAsync('UPDATE c1_annotations SET deleted = 1, updated_at = ? WHERE id = ?', [now, id]);
    } else {
      on = true;
      await db.runAsync(
        `INSERT INTO c1_annotations (id, user_id, lesson_id, kind, block, quote, note, color, deleted, created_at, updated_at) VALUES (?, ?, ?, 'bookmark', ?, ?, NULL, NULL, 0, ?, ?)
         ON CONFLICT(id) DO UPDATE SET deleted = 0, quote = excluded.quote, updated_at = excluded.updated_at`,
        [id, userId, lessonId, block, clipQuote(quote), now, now],
      );
    }
    await pushAnnotation(db, id, now);
  });
  return on;
}

export type AnnotationItem = Annotation & { lessonTitle: string };
export async function listAllAnnotations(db: SQLiteDatabase, lang: Lang): Promise<AnnotationItem[]> {
  const userId = (await getSetting(db, 'current_user_id')) ?? '';
  const rows = await db.getAllAsync<AnnRow & { title_i18n: string | null }>(
    `SELECT a.*, l.title_i18n FROM c1_annotations a LEFT JOIN lessons l ON l.id = a.lesson_id
     WHERE a.user_id = ? AND a.deleted = 0 ORDER BY a.updated_at DESC`,
    [userId],
  );
  return rows.map((r) => ({ ...toAnn(r), lessonTitle: r.title_i18n ? localized(r.title_i18n, lang) : r.lesson_id }));
}

// ---------- Cartes mentales ----------
export type MindMapItem = { id: string; title: string; topicName: string; reviewed: boolean };
export async function listMindMaps(db: SQLiteDatabase, lang: Lang): Promise<MindMapItem[]> {
  const rows = await db.getAllAsync<{ id: string; title_i18n: string; name_i18n: string; reviewed: number }>(
    'SELECT m.id, m.title_i18n, t.name_i18n, m.reviewed FROM c1_mindmaps m JOIN topics t ON t.id = m.topic_id ORDER BY m.id',
  );
  return rows.map((r) => ({ id: r.id, title: localized(r.title_i18n, lang), topicName: localized(r.name_i18n, lang), reviewed: r.reviewed === 1 }));
}
export async function loadMindMap(db: SQLiteDatabase, id: string, lang: Lang): Promise<{ title: string; reviewed: boolean; data: MindMapData } | null> {
  const r = await db.getFirstAsync<{ title_i18n: string; data: string; reviewed: number }>('SELECT title_i18n, data, reviewed FROM c1_mindmaps WHERE id = ?', [id]);
  if (!r) return null;
  try {
    return { title: localized(r.title_i18n, lang), reviewed: r.reviewed === 1, data: JSON.parse(r.data) as MindMapData };
  } catch {
    return null;
  }
}

// ---------- Annales : statistiques par chapitre ----------
export type AnnaleStats = { stats: ChapterStat[]; papers: number; example: boolean; questionsByChapter: Record<string, number> };
export async function loadAnnaleStats(db: SQLiteDatabase, examCode?: string): Promise<AnnaleStats> {
  const rows = await db.getAllAsync<{ annale_id: string; chapter: string; count: number; is_example: number }>(
    `SELECT t.annale_id, t.chapter, t.count, a.is_example FROM c1_annale_themes t JOIN c1_annales a ON a.id = t.annale_id
     ${examCode ? 'WHERE a.exam_code = ?' : ''}`,
    examCode ? [examCode] : [],
  );
  const q = await db.getAllAsync<{ chapter: string; n: number }>('SELECT chapter, COUNT(*) AS n FROM questions WHERE chapter IS NOT NULL AND published = 1 GROUP BY chapter');
  return {
    stats: chapterStats(rows.map((r) => ({ annaleId: r.annale_id, chapter: r.chapter, count: r.count }))),
    papers: new Set(rows.map((r) => r.annale_id)).size,
    example: rows.length > 0 && rows.every((r) => r.is_example === 1),
    questionsByChapter: Object.fromEntries(q.map((x) => [x.chapter, x.n])),
  };
}

export type AnnaleItem = { id: string; examCode: string; year: number; title: string; pdfUrl: string | null; solutionUrl: string | null; example: boolean };
export async function listAnnaleIndex(db: SQLiteDatabase, lang: Lang): Promise<AnnaleItem[]> {
  const rows = await db.getAllAsync<{ id: string; exam_code: string; edition_year: number; title_i18n: string; pdf_url: string | null; solution_url: string | null; is_example: number }>(
    'SELECT * FROM c1_annales ORDER BY edition_year DESC, id',
  );
  return rows.map((r) => ({ id: r.id, examCode: r.exam_code, year: r.edition_year, title: localized(r.title_i18n, lang), pdfUrl: r.pdf_url, solutionUrl: r.solution_url, example: r.is_example === 1 }));
}

// ---------- Questions par chapitre (entraînement) ----------
export async function listChapters(db: SQLiteDatabase): Promise<{ chapter: string; n: number; reviewed: number }[]> {
  return db.getAllAsync('SELECT chapter, COUNT(*) AS n, SUM(reviewed) AS reviewed FROM questions WHERE chapter IS NOT NULL AND published = 1 GROUP BY chapter ORDER BY chapter');
}
