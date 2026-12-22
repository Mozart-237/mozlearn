// Contenus générés : import validé -> file « à relire » -> approbation humaine -> publication locale (non relu par un enseignant).
import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { enqueueChange } from '../../sync/queue';
import { indexDoc } from '../study/search';
import { audit, requireUser } from './repository';
import { getTemplate } from './prompts';
import { parseGeneratedJson, type GenKind, type Parsed } from './validate';

export type GeneratedRow = { id: string; kind: GenKind; title: string; status: 'pending' | 'approved' | 'rejected'; payload: Parsed['data']; topicId: string | null; createdAt: number; templateVersion: number };

export async function importGenerated(db: SQLiteDatabase, kind: GenKind, jsonText: string, now = Date.now()): Promise<{ ok: true; id: string } | { ok: false; errors: string[] }> {
  const userId = await requireUser(db);
  const res = parseGeneratedJson(kind, jsonText);
  if (!res.ok) { await audit(db, userId, 'import', { kind, ok: false, errors: res.errors.slice(0, 5) }, null, now); return res; }
  const d = res.value.data as any;
  const title = kind === 'lesson' ? d.title : kind === 'qcm' ? `${d.questions.length} QCM` : kind === 'flashcards' ? `${d.cards.length} cards` : `${d.days.length} days`;
  const tpl = getTemplate(kind)!;
  const id = newId('gen');
  await db.runAsync(`INSERT INTO e_ai_generated (id, user_id, kind, template_id, template_version, title, payload, status, reviewed, created_at, updated_at) VALUES (?,?,?,?,?,?,?,'pending',0,?,?)`,
    [id, userId, kind, tpl.id, tpl.version, title, JSON.stringify(res.value.data), now, now]);
  await audit(db, userId, 'import', { kind, ok: true, id }, null, now);
  return { ok: true, id };
}

export async function listGenerated(db: SQLiteDatabase, status?: GeneratedRow['status']): Promise<GeneratedRow[]> {
  const userId = await requireUser(db);
  const rows = await db.getAllAsync<any>(`SELECT * FROM e_ai_generated WHERE user_id = ? ${status ? 'AND status = ?' : ''} ORDER BY created_at DESC, rowid DESC`, status ? [userId, status] : [userId]);
  return rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, status: r.status, payload: JSON.parse(r.payload), topicId: r.topic_id, createdAt: r.created_at, templateVersion: r.template_version }));
}

export async function rejectGenerated(db: SQLiteDatabase, id: string, now = Date.now()): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync("UPDATE e_ai_generated SET status = 'rejected', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'pending'", [now, id, userId]);
  await audit(db, userId, 'reject', { id }, null, now);
}

const prov = (now: number) => JSON.stringify({ by: 'ai', model: null, date: new Date(now).toISOString().slice(0, 10), pack: null, packVersion: null });

/** Approuve et publie en local. Publié = visible dans les révisions, TOUJOURS marqué reviewed = 0 / provenance IA. */
export async function approveGenerated(db: SQLiteDatabase, id: string, topicId: string | null, now = Date.now()): Promise<{ published: number }> {
  const userId = await requireUser(db);
  const row = (await listGenerated(db, 'pending')).find((r) => r.id === id);
  if (!row) throw new Error('not_found');
  const needsTopic = row.kind !== 'plan';
  if (needsTopic) {
    const t = topicId ? await db.getFirstAsync('SELECT id FROM topics WHERE id = ?', [topicId]) : null;
    if (!t) throw new Error('topic_required');
  }
  let published = 0;
  await db.withTransactionAsync(async () => {
    const d = row.payload as any;
    if (row.kind === 'flashcards') {
      for (const [i, c] of (d.cards as any[]).entries()) {
        const cid = `ai_${id}_${i}`;
        await db.runAsync('INSERT OR REPLACE INTO flashcards (id, topic_id, front_i18n, back_i18n, difficulty, updated_at, reviewed) VALUES (?,?,?,?,?,?,0)', [cid, topicId, JSON.stringify({ fr: c.front, en: c.front, ar: c.front, pt: c.front }), JSON.stringify({ fr: c.back, en: c.back, ar: c.back, pt: c.back }), c.difficulty, now]);
        await indexDoc(db, { kind: 'flashcard', ref: cid, title: c.front, body: c.back, topicId });
        published += 1;
      }
    } else if (row.kind === 'qcm') {
      for (const [i, q] of (d.questions as any[]).entries()) {
        const qid = `ai_${id}_${i}`;
        await db.runAsync(`INSERT OR REPLACE INTO questions (id, topic_id, kind, statement_i18n, explanation_i18n, difficulty, published, updated_at, reviewed) VALUES (?,?,'single',?,?,?,1,?,0)`,
          [qid, topicId, JSON.stringify({ fr: q.statement, en: q.statement, ar: q.statement, pt: q.statement }), JSON.stringify({ fr: q.explanation, en: q.explanation, ar: q.explanation, pt: q.explanation }), q.difficulty, now]);
        await db.runAsync('DELETE FROM choices WHERE question_id = ?', [qid]);
        for (const [j, c] of (q.choices as any[]).entries()) await db.runAsync('INSERT INTO choices (id, question_id, label_i18n, is_correct, position) VALUES (?,?,?,?,?)', [`${qid}_c${j}`, qid, JSON.stringify({ fr: c.text, en: c.text, ar: c.text, pt: c.text }), c.correct ? 1 : 0, j]);
        await indexDoc(db, { kind: 'question', ref: qid, title: q.statement, body: q.explanation, topicId });
        published += 1;
      }
    } else if (row.kind === 'lesson') {
      const lid = `ai_${id}`;
      await db.runAsync(`INSERT OR REPLACE INTO lessons (id, topic_id, kind, title_i18n, body_i18n, difficulty, position, published, updated_at, format, provenance, reviewed) VALUES (?,?, 'text', ?, ?, 1, 900, 1, ?, 'latex', ?, 0)`,
        [lid, topicId, JSON.stringify({ fr: d.title, en: d.title, ar: d.title, pt: d.title }), JSON.stringify({ fr: d.latex, en: d.latex, ar: d.latex, pt: d.latex }), now, prov(now)]);
      published = 1;
    } else published = d.days.length; // plan : conservé tel quel, consultable dans l'écran de relecture
    await db.runAsync("UPDATE e_ai_generated SET status = 'approved', topic_id = ?, updated_at = ? WHERE id = ?", [needsTopic ? topicId : null, now, id]);
    await enqueueChange(db, 'e_ai_generated', id, 'upsert', { id, kind: row.kind, status: 'approved', template_version: row.templateVersion }, now);
    await audit(db, userId, 'approve', { id, kind: row.kind, published }, null, now);
  });
  return { published };
}
