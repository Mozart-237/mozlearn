import type { SQLiteDatabase } from 'expo-sqlite';

export type Migration = { version: number; sql: string };

export type ModuleSeed = {
  /** identifiant stable, sert de clé `seed_<id>` dans app_settings */
  id: string;
  /** à augmenter quand les données de départ du module changent */
  version: number;
  run(db: SQLiteDatabase, now: number): Promise<void>;
};

export type UserTable = { table: string; where: string };

export type ConflictStrategy = 'server_wins' | 'last_write_wins' | 'merge_progress';

/** Tout ce qu'un module (lot de travail) branche sur le socle commun. */
export type DbModule = {
  id: string;
  /** plage de versions réservée au module (voir docs/DEV_GUIDE.md) */
  migrations: Migration[];
  seeds: ModuleSeed[];
  /** tables personnelles : export RGPD + effacement (ordre = ordre de création) */
  userTables: UserTable[];
  /** stratégie de résolution de conflit par entité synchronisée */
  conflicts: Record<string, ConflictStrategy>;
};
