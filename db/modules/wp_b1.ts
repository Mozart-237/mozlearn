import type { DbModule } from './types';
import { MIGRATION_20_REFERENCE, MIGRATION_21_USER, MIGRATION_22_INTEGRITY } from '../../features/catalog2/schema';
import { B1_SEED_VERSION, seedB1 } from '../../features/catalog2/seed';

// Lot b1 (catalogue des concours + intégrité). Versions de migration réservées : 20 à 29.
export const module_b1: DbModule = {
  id: 'b1',
  migrations: [
    { version: 20, sql: MIGRATION_20_REFERENCE },
    { version: 21, sql: MIGRATION_21_USER },
    { version: 22, sql: MIGRATION_22_INTEGRITY },
  ],
  seeds: [{ id: 'b1_catalog', version: B1_SEED_VERSION, run: (db, now) => seedB1(db, now) }],
  userTables: [
    { table: 'b1_choices', where: 'user_id = ?' },
    { table: 'b1_checklist', where: 'user_id = ?' },
    { table: 'b1_reports', where: 'user_id = ?' },
    { table: 'b1_seen', where: 'user_id = ?' },
    { table: 'b1_dayj', where: 'user_id = ?' },
    { table: 'b1_charter', where: 'user_id = ?' },
    { table: 'b1_single_use', where: 'user_id = ?' },
    { table: 'b1_integrity_events', where: 'user_id = ?' },
  ],
  conflicts: {
    b1_choices: 'last_write_wins',
    b1_checklist: 'last_write_wins',
    b1_reports: 'server_wins',
    b1_dayj: 'last_write_wins',
  },
};
