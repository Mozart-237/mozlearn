import type { DbModule } from './types';
import { MIGRATION_170_J2, MIGRATION_171_J2 } from '../../features/support/schema';

// Lot j2 (support, croissance). Versions de migration réservées : 170 à 179. Aucune donnée de départ.
export const module_j2: DbModule = {
  id: 'j2',
  migrations: [{ version: 170, sql: MIGRATION_170_J2 }, { version: 171, sql: MIGRATION_171_J2 }],
  seeds: [],
  userTables: [
    { table: 'j2_tickets', where: 'user_id = ?' },
    { table: 'j2_bug_log', where: 'user_id = ?' },
    { table: 'j2_campaigns', where: 'user_id = ?' },
    { table: 'j2_share_log', where: 'user_id = ?' },
  ],
  conflicts: {},
};
