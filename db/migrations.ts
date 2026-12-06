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
];
