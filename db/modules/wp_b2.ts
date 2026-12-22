import type { DbModule } from './types';
import {
  B2_SEED_VERSION, MIGRATION_30_ORIENTATION, MIGRATION_31_AFTER, MIGRATION_32_NETWORK, MIGRATION_33_FUNDING, MIGRATION_34_LOGISTICS, USER_TABLES,
} from '../../features/postexam2/schema';
import { seedB2 } from '../../features/postexam2/store';

// Lot b2 (orientation, après le concours, financement, logistique). Versions de migration réservées : 30 à 39.
export const module_b2: DbModule = {
  id: 'b2',
  migrations: [
    { version: 30, sql: MIGRATION_30_ORIENTATION },
    { version: 31, sql: MIGRATION_31_AFTER },
    { version: 32, sql: MIGRATION_32_NETWORK },
    { version: 33, sql: MIGRATION_33_FUNDING },
    { version: 34, sql: MIGRATION_34_LOGISTICS },
  ],
  seeds: [{ id: 'b2_examples', version: B2_SEED_VERSION, run: (db, now) => seedB2(db, now) }],
  userTables: USER_TABLES.map((table) => ({ table, where: 'user_id = ?' })),
  conflicts: {
    b2_assess: 'last_write_wins', b2_careers: 'last_write_wins', b2_planb: 'last_write_wins', b2_tasks: 'last_write_wins',
    b2_results: 'last_write_wins', b2_money: 'last_write_wins', b2_feedback: 'last_write_wins', b2_contacts: 'last_write_wins',
    b2_schol: 'last_write_wins', b2_docs: 'last_write_wins', b2_trips: 'last_write_wins', b2_lodging: 'last_write_wins',
  },
};
