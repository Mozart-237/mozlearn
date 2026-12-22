import { SCHEMA_SQL } from './schema';
import { moduleMigrations } from './modules';

// Chaque évolution future de la base = une nouvelle entrée avec un numéro plus grand.
// Ne jamais modifier une migration déjà publiée.
const CORE_MIGRATIONS: { version: number; sql: string }[] = [
  { version: 1, sql: SCHEMA_SQL },
  {
    version: 2,
    sql: `
      ALTER TABLE sync_queue ADD COLUMN next_attempt_at INTEGER NOT NULL DEFAULT 0;
      CREATE INDEX IF NOT EXISTS idx_sync_due ON sync_queue(next_attempt_at);
    `,
  },
  {
    // Section 1.2 : profil complet (région, ville, série, diplômes) + 1.1 : numéro vérifié
    version: 3,
    sql: `
      ALTER TABLE users ADD COLUMN region TEXT;
      ALTER TABLE users ADD COLUMN city TEXT;
      ALTER TABLE users ADD COLUMN series TEXT;
      ALTER TABLE users ADD COLUMN diplomas TEXT;
      ALTER TABLE users ADD COLUMN phone_verified_at INTEGER;
    `,
  },
  {
    // Section 2 : pays pilotes, fiabilité des fiches, conditions/pièces, alertes d'inscription
    version: 4,
    sql: `
      ALTER TABLE countries ADD COLUMN pilot INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE exams ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS exam_requirements (
        id TEXT PRIMARY KEY,
        exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK (kind IN ('condition','document')),
        text_i18n TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_requirements_exam ON exam_requirements(exam_id, kind, position);
      CREATE TABLE IF NOT EXISTS exam_alerts (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, exam_id)
      );
    `,
  },
  {
    // Section 3 : fiches de formules, relecture des contenus, carnet d'erreurs
    version: 5,
    sql: `
      ALTER TABLE topics ADD COLUMN formulas_i18n TEXT;
      ALTER TABLE lessons ADD COLUMN reviewed INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE questions ADD COLUMN reviewed INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS error_notebook (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        error_type TEXT NOT NULL DEFAULT 'gap' CHECK (error_type IN ('gap','hasty','slow','careless')),
        wrong_count INTEGER NOT NULL DEFAULT 1,
        ease REAL NOT NULL DEFAULT 2.5,
        interval_days INTEGER NOT NULL DEFAULT 0,
        reps INTEGER NOT NULL DEFAULT 0,
        lapses INTEGER NOT NULL DEFAULT 0,
        due_at INTEGER NOT NULL DEFAULT 0,
        last_wrong_at INTEGER NOT NULL DEFAULT 0,
        mastered INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, question_id)
      );
      CREATE INDEX IF NOT EXISTS idx_notebook_due ON error_notebook(user_id, mastered, due_at);
    `,
  },
  {
    // Section 4 : fréquence d'une question au concours, signalement d'erreurs par les élèves
    version: 6,
    sql: `
      ALTER TABLE questions ADD COLUMN frequency INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS question_reports (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        reason TEXT NOT NULL CHECK (reason IN ('statement','answer','explanation','typo','other')),
        message TEXT,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','fixed','rejected')),
        created_at INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0,
        UNIQUE (user_id, question_id, reason)
      );
      CREATE INDEX IF NOT EXISTS idx_reports_question ON question_reports(question_id, status);
    `,
  },
];

// Noyau (1-9) puis modules (10+), triés. Les numéros doivent être uniques.
export const MIGRATIONS: { version: number; sql: string }[] = [
  ...CORE_MIGRATIONS,
  ...moduleMigrations(),
].sort((a, b) => a.version - b.version);
