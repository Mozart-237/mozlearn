import { SCHEMA_SQL } from './schema';

// Chaque évolution future de la base = une nouvelle entrée avec un numéro plus grand.
// Ne jamais modifier une migration déjà publiée.
export const MIGRATIONS: { version: number; sql: string }[] = [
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
];
