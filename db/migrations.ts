import { SCHEMA_SQL } from './schema';

// Chaque évolution future de la base = une nouvelle entrée avec un numéro plus grand.
// Ne jamais modifier une migration déjà publiée.
export const MIGRATIONS: { version: number; sql: string }[] = [
  { version: 1, sql: SCHEMA_SQL },
];
