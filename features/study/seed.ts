// Données de départ du lot c1 : pack d'exemple ISE (non relu) + indexation plein texte des contenus déjà présents.
import type { SQLiteDatabase } from 'expo-sqlite';
import { buildIseDemoPack } from '../../data/packs/iseDemo';
import { localizedAll } from './repository';
import { importPack, type ImportResult } from './packImport';
import { indexDoc } from './search';
import { detectFormat, lessonToPlain, richtextToPlain } from './plain';

export async function reindexExistingContent(db: SQLiteDatabase): Promise<void> {
  const lessons = await db.getAllAsync<{ id: string; topic_id: string; title_i18n: string; body_i18n: string | null; format: string | null }>(
    'SELECT id, topic_id, title_i18n, body_i18n, format FROM lessons WHERE published = 1',
  );
  for (const l of lessons) {
    const body = localizedAll(l.body_i18n);
    await indexDoc(db, { kind: 'lesson', ref: l.id, title: localizedAll(l.title_i18n), body: lessonToPlain(detectFormat(l.format, body), body), topicId: l.topic_id });
  }
  const cards = await db.getAllAsync<{ id: string; topic_id: string; front_i18n: string; back_i18n: string }>('SELECT id, topic_id, front_i18n, back_i18n FROM flashcards');
  for (const c of cards) {
    await indexDoc(db, { kind: 'flashcard', ref: c.id, title: richtextToPlain(localizedAll(c.front_i18n)), body: richtextToPlain(localizedAll(c.back_i18n)), topicId: c.topic_id });
  }
  const qs = await db.getAllAsync<{ id: string; topic_id: string; statement_i18n: string; explanation_i18n: string | null; chapter: string | null }>(
    'SELECT id, topic_id, statement_i18n, explanation_i18n, chapter FROM questions WHERE published = 1',
  );
  for (const q of qs) {
    await indexDoc(db, { kind: 'question', ref: q.id, title: richtextToPlain(localizedAll(q.statement_i18n)), body: `${q.chapter ?? ''} ${richtextToPlain(localizedAll(q.explanation_i18n))}`, topicId: q.topic_id });
  }
}

// Le seed n'ajoute AUCUN contenu pédagogique : il indexe seulement l'existant pour la recherche.
// Le pack d'exemple ISE s'installe à la demande (écran « Leçons et révision »), pour ne pas mélanger du contenu IA non relu au reste.
export async function seedStudyContent(db: SQLiteDatabase): Promise<void> {
  await reindexExistingContent(db);
}

export async function installDemoPack(db: SQLiteDatabase): Promise<ImportResult> {
  return importPack(db, buildIseDemoPack());
}
