import type { DbModule } from './types';
import { MIGRATION_130_G3 } from '../../features/guardian/schema';
import { MIGRATION_131_G3 } from '../../features/school/schema';
import { MIGRATION_132_G3, MIGRATION_133_G3 } from '../../features/ecosystem/schema';

// Lot g3 (parents, écoles, écosystème). Versions de migration réservées : 130 à 139.
// Aucune donnée de départ : aucun faux enfant, élève, école, partenaire ni annonce.
export const module_g3: DbModule = {
  id: 'g3',
  migrations: [
    { version: 130, sql: MIGRATION_130_G3 }, { version: 131, sql: MIGRATION_131_G3 },
    { version: 132, sql: MIGRATION_132_G3 }, { version: 133, sql: MIGRATION_133_G3 },
  ],
  seeds: [],
  userTables: [
    { table: 'g3_shares', where: 'link_id IN (SELECT id FROM g3_links WHERE child_id = ?)' },
    { table: 'g3_links', where: 'child_id = ?' },
    { table: 'g3_screen_rules', where: 'user_id = ?' },
    { table: 'g3_class_stats', where: 'class_id IN (SELECT id FROM g3_classes WHERE user_id = ?)' },
    { table: 'g3_assignments', where: 'user_id = ?' },
    { table: 'g3_classes', where: 'user_id = ?' },
    { table: 'g3_memberships', where: 'user_id = ?' },
    { table: 'g3_webhooks', where: 'user_id = ?' },
    { table: 'g3_sso', where: 'user_id = ?' },
    { table: 'g3_audit', where: 'user_id = ?' },
  ],
  conflicts: {
    g3_link: 'server_wins', g3_share: 'last_write_wins', g3_screen_rules: 'last_write_wins', g3_class: 'server_wins',
    g3_assignment: 'server_wins', g3_membership: 'server_wins', g3_webhook: 'last_write_wins', g3_sso: 'server_wins',
  },
};
