// Importeur de packs de contenu : validation stricte puis écriture en UNE transaction (tout ou rien), idempotent.
import type { SQLiteDatabase } from 'expo-sqlite';
import { validatePack, type Pack, type PackIssue } from './pack';
import { indexDoc, removeFromIndex } from './search';
import { lessonToPlain, richtextToPlain } from './plain';

export type ImportCounts = { topics: number; lessons: number; flashcards: number; questions: number; mindmaps: number; annales: number };
export type ImportResult =
  | { ok: true; counts: ImportCounts; warnings: PackIssue[]; replaced: boolean }
  | { ok: false; errors: PackIssue[]; warnings: PackIssue[] };

class PackError extends Error {}

const T = (id: string) => `t_${id}`;

function i18n(pack: Pack, s: string): string {
  return JSON.stringify(pack.lang === 'fr' ? { fr: s } : { fr: s, [pack.lang]: s });
}

export async function loadExistingTopicIds(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM topics');
  return rows.map((r) => (r.id.startsWith('t_') ? r.id.slice(2) : r.id));
}

// Écrit le pack (sans transaction : l'appelant l'a ouverte). Le pack DOIT déjà être validé.
export async function applyPack(db: SQLiteDatabase, pack: Pack, now: number): Promise<ImportCounts> {
  const reviewed = pack.reviewed === 1 ? 1 : 0;
  const provenance = (model?: string, date?: string) =>
    JSON.stringify({ by: pack.generated?.by ?? 'human', model: model ?? pack.generated?.model ?? null, date: date ?? pack.generated?.date ?? null, pack: pack.id, packVersion: pack.version });
  const counts: ImportCounts = { topics: 0, lessons: 0, flashcards: 0, questions: 0, mindmaps: 0, annales: 0 };

  for (const [i, t] of (pack.topics ?? []).entries()) {
    const subject = await db.getFirstAsync<{ id: string }>('SELECT id FROM subjects WHERE code = ?', [t.subject]);
    if (!subject) throw new PackError(`matière inconnue : ${t.subject}`);
    await db.runAsync(
      `INSERT INTO topics (id, subject_id, position, name_i18n, summary_i18n, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET subject_id = excluded.subject_id, name_i18n = excluded.name_i18n,
         summary_i18n = excluded.summary_i18n, updated_at = excluded.updated_at`,
      [T(t.id), subject.id, 100 + i, i18n(pack, t.name), t.summary ? i18n(pack, t.summary) : null, now],
    );
    counts.topics += 1;
  }
  const topicOk = async (local: string) => {
    const r = await db.getFirstAsync<{ id: string }>('SELECT id FROM topics WHERE id = ?', [T(local)]);
    if (!r) throw new PackError(`thème introuvable : ${local}`);
    return T(local);
  };

  const keep = { lessons: new Set<string>(), cards: new Set<string>(), questions: new Set<string>(), maps: new Set<string>(), annales: new Set<string>() };

  for (const [i, l] of (pack.lessons ?? []).entries()) {
    const id = `l_${l.id}`;
    keep.lessons.add(id);
    const topic = await topicOk(l.topic);
    await db.runAsync(
      `INSERT INTO lessons (id, topic_id, kind, title_i18n, body_i18n, duration_min, difficulty, position, version, published, reviewed, format, provenance, pack_id, updated_at)
       VALUES (?, ?, 'text', ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET topic_id = excluded.topic_id, title_i18n = excluded.title_i18n, body_i18n = excluded.body_i18n,
         duration_min = excluded.duration_min, difficulty = excluded.difficulty, position = excluded.position, version = excluded.version,
         published = 1, reviewed = excluded.reviewed, format = excluded.format, provenance = excluded.provenance,
         pack_id = excluded.pack_id, updated_at = excluded.updated_at`,
      [id, topic, i18n(pack, l.title), i18n(pack, l.body), l.durationMin ?? null, l.difficulty ?? 2, i, pack.version, reviewed, l.format,
        provenance(l.provenance?.model, l.provenance?.date), pack.id, now],
    );
    await db.runAsync('DELETE FROM c1_media WHERE lesson_id = ?', [id]);
    for (const m of l.media ?? []) {
      await db.runAsync('INSERT INTO c1_media (id, lesson_id, pack_id, kind, file, caption) VALUES (?, ?, ?, ?, ?, ?)', [m.id, id, pack.id, m.kind, m.file, m.caption ?? null]);
    }
    await indexDoc(db, { kind: 'lesson', ref: id, title: l.title, body: lessonToPlain(l.format, l.body), topicId: topic });
    counts.lessons += 1;
  }

  for (const c of pack.flashcards ?? []) {
    const id = `f_${c.id}`;
    keep.cards.add(id);
    const topic = await topicOk(c.topic);
    await db.runAsync(
      `INSERT INTO flashcards (id, topic_id, front_i18n, back_i18n, difficulty, pack_id, reviewed, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET topic_id = excluded.topic_id, front_i18n = excluded.front_i18n, back_i18n = excluded.back_i18n,
         difficulty = excluded.difficulty, pack_id = excluded.pack_id, reviewed = excluded.reviewed, updated_at = excluded.updated_at`,
      [id, topic, i18n(pack, c.front), i18n(pack, c.back), c.difficulty ?? 1, pack.id, reviewed, now],
    );
    await indexDoc(db, { kind: 'flashcard', ref: id, title: richtextToPlain(c.front), body: richtextToPlain(c.back), topicId: topic });
    counts.flashcards += 1;
  }

  for (const q of pack.questions ?? []) {
    const id = `q_${q.id}`;
    keep.questions.add(id);
    const topic = await topicOk(q.topic);
    const key = q.kind === 'numeric' ? JSON.stringify({ numeric: q.answerKey?.numeric, tolerance: q.answerKey?.tolerance ?? 0 }) : null;
    await db.runAsync(
      `INSERT INTO questions (id, topic_id, kind, statement_i18n, explanation_i18n, difficulty, points, year, answer_key, published, reviewed, chapter, pack_id, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET topic_id = excluded.topic_id, kind = excluded.kind, statement_i18n = excluded.statement_i18n,
         explanation_i18n = excluded.explanation_i18n, difficulty = excluded.difficulty, points = excluded.points, year = excluded.year,
         answer_key = excluded.answer_key, published = 1, reviewed = excluded.reviewed, chapter = excluded.chapter,
         pack_id = excluded.pack_id, updated_at = excluded.updated_at`,
      [id, topic, q.kind, i18n(pack, q.statement), i18n(pack, q.explanation), q.difficulty, q.points ?? 1, q.year ?? null, key, reviewed, q.chapter, pack.id, now],
    );
    await db.runAsync('DELETE FROM choices WHERE question_id = ?', [id]);
    for (const [k, c] of (q.choices ?? []).entries()) {
      await db.runAsync('INSERT INTO choices (id, question_id, label_i18n, is_correct, position) VALUES (?, ?, ?, ?, ?)', [`${id}_c${k}`, id, i18n(pack, c.label), c.correct ? 1 : 0, k]);
    }
    await indexDoc(db, { kind: 'question', ref: id, title: richtextToPlain(q.statement), body: `${q.chapter} ${richtextToPlain(q.explanation)}`, topicId: topic });
    counts.questions += 1;
  }

  for (const m of pack.mindmaps ?? []) {
    const id = `m_${m.id}`;
    keep.maps.add(id);
    const topic = await topicOk(m.topic);
    await db.runAsync(
      `INSERT INTO c1_mindmaps (id, topic_id, title_i18n, data, pack_id, reviewed, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET topic_id = excluded.topic_id, title_i18n = excluded.title_i18n, data = excluded.data,
         pack_id = excluded.pack_id, reviewed = excluded.reviewed, updated_at = excluded.updated_at`,
      [id, topic, i18n(pack, m.title), JSON.stringify({ nodes: m.nodes, links: m.links }), pack.id, reviewed, now],
    );
    counts.mindmaps += 1;
  }

  for (const a of pack.annales ?? []) {
    const id = `a_${a.id}`;
    keep.annales.add(id);
    await db.runAsync(
      `INSERT INTO c1_annales (id, exam_code, edition_year, title_i18n, pdf_url, solution_url, is_example, pack_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET exam_code = excluded.exam_code, edition_year = excluded.edition_year, title_i18n = excluded.title_i18n,
         pdf_url = excluded.pdf_url, solution_url = excluded.solution_url, is_example = excluded.is_example, pack_id = excluded.pack_id, updated_at = excluded.updated_at`,
      [id, a.exam, a.year, i18n(pack, a.title), a.pdfUrl ?? null, a.solutionUrl ?? null, a.example ? 1 : 0, pack.id, now],
    );
    await db.runAsync('DELETE FROM c1_annale_themes WHERE annale_id = ?', [id]);
    for (const t of a.themes) await db.runAsync('INSERT INTO c1_annale_themes (annale_id, chapter, count) VALUES (?, ?, ?) ON CONFLICT(annale_id, chapter) DO UPDATE SET count = count + excluded.count', [id, t.chapter, t.count]);
    counts.annales += 1;
  }

  // Éléments retirés du pack depuis la version précédente : dépubliés (jamais supprimés : l'historique de l'élève référence les questions)
  const stale = async (table: string, ids: Set<string>, kind: 'lesson' | 'flashcard' | 'question' | null, action: 'unpublish' | 'delete') => {
    const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${table} WHERE pack_id = ?`, [pack.id]);
    for (const r of rows) {
      if (ids.has(r.id)) continue;
      if (action === 'unpublish') await db.runAsync(`UPDATE ${table} SET published = 0 WHERE id = ?`, [r.id]);
      else await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, [r.id]);
      if (kind) await removeFromIndex(db, kind, r.id);
    }
  };
  await stale('lessons', keep.lessons, 'lesson', 'unpublish');
  await stale('questions', keep.questions, 'question', 'unpublish');
  await stale('flashcards', keep.cards, 'flashcard', 'delete');
  await stale('c1_mindmaps', keep.maps, null, 'delete');
  await stale('c1_annales', keep.annales, null, 'delete');

  await db.runAsync(
    `INSERT INTO c1_packs (pack_id, version, title, lang, scope, generated, reviewed, counts, imported_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(pack_id) DO UPDATE SET version = excluded.version, title = excluded.title, lang = excluded.lang, scope = excluded.scope,
       generated = excluded.generated, reviewed = excluded.reviewed, counts = excluded.counts, imported_at = excluded.imported_at`,
    [pack.id, pack.version, pack.title, pack.lang, JSON.stringify(pack.scope), pack.generated ? JSON.stringify(pack.generated) : null, reviewed, JSON.stringify(counts), now],
  );
  return counts;
}

// Importe un pack reçu en JSON (déjà parsé). Ne lève jamais : un pack invalide est rejeté sans rien écrire.
export async function importPack(db: SQLiteDatabase, input: unknown, now: number = Date.now()): Promise<ImportResult> {
  let check;
  try {
    check = validatePack(input, { existingTopics: await loadExistingTopicIds(db) });
  } catch (e) {
    return { ok: false, errors: [{ path: '', message: e instanceof Error ? e.message : 'validation impossible' }], warnings: [] };
  }
  if (!check.ok) return { ok: false, errors: check.errors, warnings: check.warnings };
  const pack = input as Pack;
  try {
    const prev = await db.getFirstAsync<{ version: number }>('SELECT version FROM c1_packs WHERE pack_id = ?', [pack.id]);
    if (prev && prev.version > pack.version) {
      return { ok: false, errors: [{ path: 'version', message: `pack plus ancien (v${pack.version}) que celui installé (v${prev.version})` }], warnings: check.warnings };
    }
    let counts!: ImportCounts;
    await db.withTransactionAsync(async () => {
      counts = await applyPack(db, pack, now);
    });
    return { ok: true, counts, warnings: check.warnings, replaced: !!prev };
  } catch (e) {
    return { ok: false, errors: [{ path: 'db', message: e instanceof Error ? e.message : 'écriture impossible' }], warnings: check.warnings };
  }
}
