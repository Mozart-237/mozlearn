import type { DbModule } from './types';
import { MIGRATION_80_D2 } from '../../features/written/schema';
import { seedD2 } from '../../features/written/repository';

// Lot d2 (épreuves écrites et orales). Versions de migration réservées : 80 à 89.
export const module_d2: DbModule = {
  id: 'd2',
  migrations: [{ version: 80, sql: MIGRATION_80_D2 }],
  seeds: [{ id: 'd2_bank', version: 1, run: seedD2 }],
  userTables: [
    { table: 'd2_rubrics', where: 'user_id = ?' },
    { table: 'd2_essays', where: 'user_id = ?' },
    { table: 'd2_review_requests', where: 'user_id = ?' },
    { table: 'd2_oral_sessions', where: 'user_id = ?' },
  ],
  conflicts: {
    d2_essays: 'last_write_wins',
    d2_oral_sessions: 'last_write_wins',
    d2_rubrics: 'server_wins',
    d2_review_requests: 'server_wins',
  },
};
