import type { DbModule } from './types';
import { seedStudyContent } from '../../features/study/seed';

// Lot c1 (contenus pédagogiques). Versions de migration réservées : 40 à 49.
export const module_c1: DbModule = {
  id: 'c1',
  migrations: [
    {
      version: 40,
      sql: `
        -- Format des leçons (richtext historique | latex), provenance IA, pack d'origine
        ALTER TABLE lessons ADD COLUMN format TEXT NOT NULL DEFAULT 'richtext';
        ALTER TABLE lessons ADD COLUMN provenance TEXT;
        ALTER TABLE lessons ADD COLUMN pack_id TEXT;
        ALTER TABLE questions ADD COLUMN chapter TEXT;
        ALTER TABLE questions ADD COLUMN pack_id TEXT;
        ALTER TABLE flashcards ADD COLUMN pack_id TEXT;
        ALTER TABLE flashcards ADD COLUMN reviewed INTEGER NOT NULL DEFAULT 0;
        CREATE INDEX IF NOT EXISTS idx_questions_chapter ON questions(chapter);
        CREATE INDEX IF NOT EXISTS idx_lessons_pack ON lessons(pack_id);

        CREATE TABLE IF NOT EXISTS c1_packs (
          pack_id TEXT PRIMARY KEY,
          version INTEGER NOT NULL,
          title TEXT NOT NULL,
          lang TEXT NOT NULL DEFAULT 'fr',
          scope TEXT,
          generated TEXT,
          reviewed INTEGER NOT NULL DEFAULT 0,
          counts TEXT,
          imported_at INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS c1_media (
          id TEXT NOT NULL,
          lesson_id TEXT NOT NULL,
          pack_id TEXT,
          kind TEXT NOT NULL CHECK (kind IN ('image','video','audio','pdf')),
          file TEXT NOT NULL,
          caption TEXT,
          PRIMARY KEY (lesson_id, id)
        );

        CREATE TABLE IF NOT EXISTS c1_mindmaps (
          id TEXT PRIMARY KEY,
          topic_id TEXT NOT NULL,
          title_i18n TEXT NOT NULL,
          data TEXT NOT NULL,
          pack_id TEXT,
          reviewed INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS c1_annales (
          id TEXT PRIMARY KEY,
          exam_code TEXT NOT NULL,
          edition_year INTEGER NOT NULL,
          title_i18n TEXT NOT NULL,
          pdf_url TEXT,
          solution_url TEXT,
          is_example INTEGER NOT NULL DEFAULT 0,
          pack_id TEXT,
          updated_at INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS c1_annale_themes (
          annale_id TEXT NOT NULL REFERENCES c1_annales(id) ON DELETE CASCADE,
          chapter TEXT NOT NULL,
          count INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (annale_id, chapter)
        );

        -- Données personnelles (export / effacement / synchronisation)
        CREATE TABLE IF NOT EXISTS c1_card_state (
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          card_id TEXT NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
          ease REAL NOT NULL DEFAULT 2.5,
          interval_days INTEGER NOT NULL DEFAULT 0,
          reps INTEGER NOT NULL DEFAULT 0,
          lapses INTEGER NOT NULL DEFAULT 0,
          due_at INTEGER NOT NULL DEFAULT 0,
          last_review_at INTEGER,
          updated_at INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (user_id, card_id)
        );
        CREATE INDEX IF NOT EXISTS idx_c1_card_due ON c1_card_state(user_id, due_at);

        CREATE TABLE IF NOT EXISTS c1_annotations (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          lesson_id TEXT NOT NULL,
          kind TEXT NOT NULL CHECK (kind IN ('highlight','note','bookmark')),
          block INTEGER NOT NULL DEFAULT 0,
          quote TEXT,
          note TEXT,
          color TEXT,
          deleted INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_c1_annotations_lesson ON c1_annotations(user_id, lesson_id, deleted);

        -- Recherche plein texte : index inversé (termes normalisés, sans accents)
        CREATE TABLE IF NOT EXISTS c1_search_doc (
          kind TEXT NOT NULL,
          ref TEXT NOT NULL,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          topic_id TEXT,
          PRIMARY KEY (kind, ref)
        );
        CREATE TABLE IF NOT EXISTS c1_search_term (
          term TEXT NOT NULL,
          kind TEXT NOT NULL,
          ref TEXT NOT NULL,
          n INTEGER NOT NULL DEFAULT 1,
          PRIMARY KEY (term, kind, ref)
        );
      `,
    },
  ],
  seeds: [{ id: 'c1_content', version: 1, run: (db) => seedStudyContent(db) }],
  userTables: [
    { table: 'c1_card_state', where: 'user_id = ?' },
    { table: 'c1_annotations', where: 'user_id = ?' },
  ],
  conflicts: { c1_annotations: 'last_write_wins', c1_card_state: 'merge_progress' },
};
