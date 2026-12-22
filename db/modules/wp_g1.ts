import type { DbModule } from './types';
import { MIGRATION_110_G1, MIGRATION_111_G1 } from '../../features/community/schema';

// Lot g1 (communauté, sécurité des échanges). Versions de migration réservées : 110 à 119.
// Aucune donnée de départ : aucun faux groupe, message ou utilisateur.
export const module_g1: DbModule = {
  id: 'g1',
  migrations: [{ version: 110, sql: MIGRATION_110_G1 }, { version: 111, sql: MIGRATION_111_G1 }],
  seeds: [],
  userTables: [
    { table: 'g1_profile', where: 'user_id = ?' },
    { table: 'g1_groups', where: 'user_id = ?' },
    { table: 'g1_posts', where: 'owner_user_id = ?' },
    { table: 'g1_reports', where: 'user_id = ?' },
    { table: 'g1_blocks', where: 'user_id = ?' },
    { table: 'g1_hidden', where: 'user_id = ?' },
    { table: 'g1_mod_queue', where: 'user_id = ?' },
    { table: 'g1_actions', where: 'user_id = ?' },
    { table: 'g1_dm', where: 'user_id = ?' },
  ],
  conflicts: { g1_post: 'server_wins', g1_group: 'last_write_wins', g1_block: 'last_write_wins', g1_report: 'server_wins', g1_dm: 'server_wins' },
};
