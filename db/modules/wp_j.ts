import type { DbModule } from './types';
import { MIGRATION_160_J, MIGRATION_161_J } from '../../features/notify/schema';

// Lot j (notifications et bien-être). Versions de migration réservées : 160 à 169.
// Aucune donnée de départ : ni numéro d'aide, ni témoignage, ni statistique.
export const module_j: DbModule = {
  id: 'j',
  migrations: [{ version: 160, sql: MIGRATION_160_J }, { version: 161, sql: MIGRATION_161_J }],
  seeds: [],
  userTables: [
    { table: 'j_notify_settings', where: 'user_id = ?' },
    { table: 'j_notify_prefs', where: 'user_id = ?' },
    { table: 'j_push_log', where: 'user_id = ?' },
    { table: 'j_moods', where: 'user_id = ?' },
    { table: 'j_sleep', where: 'user_id = ?' },
    { table: 'j_tool_sessions', where: 'user_id = ?' },
    { table: 'j_screenings', where: 'user_id = ?' },
    { table: 'j_help_resources', where: 'user_id = ?' },
    { table: 'j_wellbeing_settings', where: 'user_id = ?' },
  ],
  conflicts: {},
};
