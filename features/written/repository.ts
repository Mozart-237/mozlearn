import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { newId } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { PROMPT_SEEDS, RUBRIC_SEEDS } from './bank';
import { countWords, parseCriteria, scoreRubric, summarizeProgress, type Criterion, type KindProgress } from './logic';
import type { ReviewChannel, ReviewTransport } from './transport';

async function requireUser(db: SQLiteDatabase): Promise<string> {
  const id = await getSetting(db, 'current_user_id');
  if (!id) throw new Error('no_user');
  return id;
}
function pick(json: string, lang: Lang): string {
  try { const o = JSON.parse(json); return o[lang] ?? o.fr ?? o.en ?? ''; } catch { return json; }
}

export async function seedD2(db: SQLiteDatabase, now: number): Promise<void> {
  for (const p of PROMPT_SEEDS) {
    await db.runAsync(
      `INSERT INTO d2_prompts (id, skill, kind, title_i18n, statement_i18n, words_target, duration_min, prep_sec, speak_sec, rubric_id, is_example, reviewed, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,1,0,?)
       ON CONFLICT(id) DO UPDATE SET skill=excluded.skill, kind=excluded.kind, title_i18n=excluded.title_i18n, statement_i18n=excluded.statement_i18n,
         words_target=excluded.words_target, duration_min=excluded.duration_min, prep_sec=excluded.prep_sec, speak_sec=excluded.speak_sec, rubric_id=excluded.rubric_id`,
      [p.id, p.skill, p.kind, JSON.stringify(p.title), JSON.stringify(p.statement), p.words ?? null, p.durationMin ?? null, p.prepSec ?? null, p.speakSec ?? null, `g_${p.kind}`, now],
    );
  }
  for (const r of RUBRIC_SEEDS) {
    const crit = r.keys.map((k) => ({ id: k, key: k, weight: 1 }));
    await db.runAsync(
      `INSERT INTO d2_rubrics (id, user_id, kind, name, criteria, source, max_score, verified, reviewed, updated_at)
       VALUES (?,NULL,?,?,?,'generic',NULL,0,0,?)
       ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, name=excluded.name, criteria=excluded.criteria`,
      [r.id, r.kind, r.kind, JSON.stringify(crit), now],
    );
  }
}

export type PromptItem = { id: string; skill: 'written' | 'oral'; kind: string; title: string; statement: string; wordsTarget: number | null; durationMin: number | null; prepSec: number; speakSec: number; isExample: boolean; rubricId: string | null };
export async function listPrompts(db: SQLiteDatabase, lang: Lang, skill: 'written' | 'oral'): Promise<PromptItem[]> {
  const rows = await db.getAllAsync<any>('SELECT * FROM d2_prompts WHERE skill = ? ORDER BY kind, id', [skill]);
  return rows.map(rowToPrompt(lang));
}
const rowToPrompt = (lang: Lang) => (r: any): PromptItem => ({
  id: r.id, skill: r.skill, kind: r.kind, title: pick(r.title_i18n, lang), statement: pick(r.statement_i18n, lang),
  wordsTarget: r.words_target, durationMin: r.duration_min, prepSec: r.prep_sec ?? 0, speakSec: r.speak_sec ?? 0, isExample: !!r.is_example, rubricId: r.rubric_id,
});
export async function getPrompt(db: SQLiteDatabase, lang: Lang, id: string): Promise<PromptItem | null> {
  const r = await db.getFirstAsync<any>('SELECT * FROM d2_prompts WHERE id = ?', [id]);
  return r ? rowToPrompt(lang)(r) : null;
}

export type RubricItem = { id: string; kind: string; name: string; criteria: Criterion[]; source: string; maxScore: number | null; verified: boolean; reviewed: boolean };
export async function listRubrics(db: SQLiteDatabase, kind: string): Promise<RubricItem[]> {
  const userId = await getSetting(db, 'current_user_id');
  const rows = await db.getAllAsync<any>('SELECT * FROM d2_rubrics WHERE kind = ? AND (user_id IS NULL OR user_id = ?) ORDER BY source, id', [kind, userId ?? '']);
  return rows.map((r) => ({ id: r.id, kind: r.kind, name: r.name, criteria: parseCriteria(r.criteria), source: r.source, maxScore: r.max_score, verified: !!r.verified, reviewed: !!r.reviewed }));
}
export async function saveUserRubric(db: SQLiteDatabase, kind: string, name: string, criteria: Criterion[], maxScore: number, source: 'user' | 'pack' = 'user', now = Date.now()): Promise<string> {
  const userId = await requireUser(db);
  const id = newId('d2r');
  await db.runAsync(`INSERT INTO d2_rubrics (id, user_id, kind, name, criteria, source, max_score, verified, reviewed, updated_at) VALUES (?,?,?,?,?,?,?,0,0,?)`,
    [id, userId, kind, name, JSON.stringify(criteria), source, maxScore, now]);
  return id;
}

export type EssayItem = { id: string; promptId: string | null; title: string; kind: string; plan: string; body: string; wordCount: number; wordsTarget: number | null; timeLimitSec: number | null; elapsedSec: number; status: 'draft' | 'submitted' | 'self_graded'; rubricId: string | null; scores: Record<string, number>; selfPercent: number | null; updatedAt: number };
async function toEssay(db: SQLiteDatabase, lang: Lang, r: any): Promise<EssayItem> {
  let title = r.custom_title ?? '';
  if (r.prompt_id) { const p = await getPrompt(db, lang, r.prompt_id); if (p) title = p.title; }
  let scores: Record<string, number> = {};
  try { scores = r.self_scores ? JSON.parse(r.self_scores) : {}; } catch { scores = {}; }
  return { id: r.id, promptId: r.prompt_id, title, kind: r.kind, plan: r.plan, body: r.body, wordCount: r.word_count, wordsTarget: r.words_target, timeLimitSec: r.time_limit_sec, elapsedSec: r.elapsed_sec, status: r.status, rubricId: r.rubric_id, scores, selfPercent: r.self_percent, updatedAt: r.updated_at };
}
async function sync(db: SQLiteDatabase, id: string, now: number) {
  const r = await db.getFirstAsync<any>('SELECT * FROM d2_essays WHERE id = ?', [id]);
  if (r) await enqueueChange(db, 'd2_essays', id, 'upsert', r, now);
}

export async function startEssay(db: SQLiteDatabase, input: { promptId?: string; customTitle?: string; kind: string; wordsTarget?: number | null; timeLimitSec?: number | null }, now = Date.now()): Promise<string> {
  const userId = await requireUser(db);
  const id = newId('d2e');
  await db.runAsync(
    `INSERT INTO d2_essays (id, user_id, prompt_id, custom_title, kind, words_target, time_limit_sec, rubric_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [id, userId, input.promptId ?? null, input.customTitle ?? null, input.kind, input.wordsTarget ?? null, input.timeLimitSec ?? null, `g_${input.kind}`, now, now],
  );
  await sync(db, id, now);
  return id;
}
export async function getEssay(db: SQLiteDatabase, lang: Lang, id: string): Promise<EssayItem | null> {
  const r = await db.getFirstAsync<any>('SELECT * FROM d2_essays WHERE id = ?', [id]);
  return r ? toEssay(db, lang, r) : null;
}
export async function saveDraft(db: SQLiteDatabase, id: string, d: { plan: string; body: string; elapsedSec: number; wordsTarget?: number | null; timeLimitSec?: number | null }, now = Date.now()): Promise<void> {
  const r = await db.runAsync(
    `UPDATE d2_essays SET plan=?, body=?, word_count=?, elapsed_sec=?, words_target=COALESCE(?, words_target), time_limit_sec=COALESCE(?, time_limit_sec), updated_at=? WHERE id=? AND status='draft'`,
    [d.plan, d.body, countWords(d.body), d.elapsedSec, d.wordsTarget ?? null, d.timeLimitSec ?? null, now, id],
  );
  if (r.changes) await sync(db, id, now);
}
export async function submitEssay(db: SQLiteDatabase, id: string, now = Date.now()): Promise<void> {
  const r = await db.getFirstAsync<any>('SELECT body FROM d2_essays WHERE id = ?', [id]);
  if (!r || !String(r.body).trim()) throw new Error('empty_essay');
  await db.runAsync(`UPDATE d2_essays SET status='submitted', submitted_at=?, updated_at=? WHERE id=? AND status='draft'`, [now, now, id]);
  await sync(db, id, now);
}
export async function selfGradeEssay(db: SQLiteDatabase, id: string, rubric: RubricItem, scores: Record<string, number>, now = Date.now()): Promise<number> {
  const pct = scoreRubric(rubric.criteria, scores);
  if (pct == null) throw new Error('incomplete_scores');
  await db.runAsync(`UPDATE d2_essays SET status='self_graded', rubric_id=?, self_scores=?, self_percent=?, updated_at=? WHERE id=? AND status IN ('submitted','self_graded')`, [rubric.id, JSON.stringify(scores), pct, now, id]);
  await sync(db, id, now);
  return pct;
}
export async function listEssays(db: SQLiteDatabase, lang: Lang, limit = 30): Promise<EssayItem[]> {
  const userId = await getSetting(db, 'current_user_id');
  const rows = await db.getAllAsync<any>('SELECT * FROM d2_essays WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?', [userId ?? '', limit]);
  return Promise.all(rows.map((r) => toEssay(db, lang, r)));
}
export async function deleteEssay(db: SQLiteDatabase, id: string, now = Date.now()): Promise<void> {
  await db.runAsync('DELETE FROM d2_review_requests WHERE essay_id = ?', [id]);
  await db.runAsync('DELETE FROM d2_essays WHERE id = ?', [id]);
  await enqueueChange(db, 'd2_essays', id, 'delete', null, now);
}

/** Demande de correction : avec le Mock (blocked) la demande reste locale, statut « simulated », aucun retour. */
export async function requestReview(db: SQLiteDatabase, transport: ReviewTransport, essay: EssayItem, channel: ReviewChannel, now = Date.now()): Promise<{ status: 'simulated' | 'sent' }> {
  const userId = await requireUser(db);
  if (essay.status === 'draft') throw new Error('not_submitted');
  const res = await transport.submit({ essayId: essay.id, channel, title: essay.title, body: essay.body, plan: essay.plan });
  const status = transport.blocked ? 'simulated' : 'sent';
  await db.runAsync(`INSERT INTO d2_review_requests (id, user_id, essay_id, channel, status, response, created_at) VALUES (?,?,?,?,?,?,?)`,
    [newId('d2q'), userId, essay.id, channel, status, JSON.stringify({ remoteId: res.requestId }), now]);
  return { status };
}
export async function listReviewRequests(db: SQLiteDatabase, essayId: string): Promise<{ id: string; channel: ReviewChannel; status: string; createdAt: number }[]> {
  const rows = await db.getAllAsync<any>('SELECT id, channel, status, created_at FROM d2_review_requests WHERE essay_id = ? ORDER BY created_at DESC', [essayId]);
  return rows.map((r) => ({ id: r.id, channel: r.channel, status: r.status, createdAt: r.created_at }));
}

export type OralItem = { id: string; title: string; kind: string; elapsedSec: number; selfPercent: number | null; notes: string; createdAt: number };
export async function saveOralSession(db: SQLiteDatabase, input: { promptId?: string; customTitle?: string; kind: string; prepSec: number; speakSec: number; elapsedSec: number; rubric: RubricItem; scores: Record<string, number>; notes: string }, now = Date.now()): Promise<number> {
  const userId = await requireUser(db);
  const pct = scoreRubric(input.rubric.criteria, input.scores);
  if (pct == null) throw new Error('incomplete_scores');
  const id = newId('d2o');
  await db.runAsync(
    `INSERT INTO d2_oral_sessions (id, user_id, prompt_id, custom_title, kind, prep_sec, speak_sec, elapsed_sec, recording, rubric_id, self_scores, self_percent, notes, created_at) VALUES (?,?,?,?,?,?,?,?,'unavailable',?,?,?,?,?)`,
    [id, userId, input.promptId ?? null, input.customTitle ?? null, input.kind, input.prepSec, input.speakSec, input.elapsedSec, input.rubric.id, JSON.stringify(input.scores), pct, input.notes, now],
  );
  const row = await db.getFirstAsync<any>('SELECT * FROM d2_oral_sessions WHERE id = ?', [id]);
  await enqueueChange(db, 'd2_oral_sessions', id, 'upsert', row, now);
  return pct;
}
export async function listOralSessions(db: SQLiteDatabase, lang: Lang, limit = 30): Promise<OralItem[]> {
  const userId = await getSetting(db, 'current_user_id');
  const rows = await db.getAllAsync<any>('SELECT * FROM d2_oral_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId ?? '', limit]);
  const out: OralItem[] = [];
  for (const r of rows) {
    const p = r.prompt_id ? await getPrompt(db, lang, r.prompt_id) : null;
    out.push({ id: r.id, title: p?.title ?? r.custom_title ?? '', kind: r.kind, elapsedSec: r.elapsed_sec, selfPercent: r.self_percent, notes: r.notes ?? '', createdAt: r.created_at });
  }
  return out;
}

export async function loadProgress(db: SQLiteDatabase, lang: Lang): Promise<{ written: KindProgress[]; oral: KindProgress[]; totalWords: number }> {
  const essays = await listEssays(db, lang, 200);
  const oral = await listOralSessions(db, lang, 200);
  return {
    written: summarizeProgress(essays.filter((e) => e.status !== 'draft').map((e) => ({ kind: e.kind, percent: e.selfPercent, at: e.updatedAt }))),
    oral: summarizeProgress(oral.map((o) => ({ kind: o.kind, percent: o.selfPercent, at: o.createdAt }))),
    totalWords: essays.reduce((a, e) => a + e.wordCount, 0),
  };
}
