import type { SQLiteDatabase } from 'expo-sqlite';
import { enqueueChange } from '../../sync/queue';
import { listRows, type Row } from '../postexam2/store';
import type { ExamLite } from './logic';

export async function loadAnswers(db: SQLiteDatabase, userId: string): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ item_id: string; score: number }>('SELECT item_id, score FROM b2_assess WHERE user_id = ?', [userId]);
  return Object.fromEntries(rows.map((r) => [r.item_id, r.score]));
}

export async function saveAnswer(db: SQLiteDatabase, userId: string, itemId: string, score: number): Promise<void> {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO b2_assess (user_id, item_id, score, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, item_id) DO UPDATE SET score = excluded.score, updated_at = excluded.updated_at`, [userId, itemId, score, now]);
    await enqueueChange(db, 'b2_assess', `${userId}:${itemId}`, 'upsert', { user_id: userId, item_id: itemId, score, updated_at: now }, now);
  });
}

export async function resetAnswers(db: SQLiteDatabase, userId: string): Promise<void> {
  await db.runAsync('DELETE FROM b2_assess WHERE user_id = ?', [userId]);
}

/** Fiches métiers : exemples (user_id NULL) + celles de l'utilisateur. */
export async function loadCareers(db: SQLiteDatabase, userId: string): Promise<Row[]> {
  return db.getAllAsync<Row>('SELECT * FROM b2_careers WHERE user_id IS NULL OR user_id = ? ORDER BY example ASC, title COLLATE NOCASE', [userId]);
}

export async function loadPlanB(db: SQLiteDatabase, userId: string): Promise<Row[]> {
  return listRows(db, 'b2_planb', userId, 'created_at DESC');
}

export async function loadCatalogExams(db: SQLiteDatabase, lang: string): Promise<ExamLite[]> {
  const rows = await db.getAllAsync<{ id: string; name_i18n: string; category: string }>('SELECT id, name_i18n, category FROM exams ORDER BY code');
  return rows.map((r) => {
    let name = r.id;
    try { const j = JSON.parse(r.name_i18n); name = j[lang] ?? j.fr ?? j.en ?? Object.values(j)[0] ?? r.id; } catch { name = r.name_i18n; }
    return { id: r.id, name: String(name), category: r.category };
  });
}
