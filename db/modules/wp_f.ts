import type { DbModule } from './types';
import { MIGRATION_100_F } from '../../features/analytics/schema';

// Lot f (suivi & analytique, impact & gouvernance). Versions de migration réservées : 100 à 109.
// Aucune donnée de départ : tout est calculé à partir des données de la personne (aucun chiffre inventé).
export const module_f: DbModule = {
  id: 'f',
  migrations: [{ version: 100, sql: MIGRATION_100_F }],
  seeds: [],
  userTables: [
    { table: 'f_goals', where: 'user_id = ?' },
    { table: 'f_milestones', where: 'user_id = ?' },
    { table: 'f_reports', where: 'user_id = ?' },
    { table: 'f_events', where: 'user_id = ?' },
    { table: 'f_consents', where: 'user_id = ?' },
    { table: 'f_decisions', where: 'user_id = ?' },
  ],
  conflicts: {
    f_goals: 'last_write_wins',
    f_milestones: 'last_write_wins',
    f_consents: 'last_write_wins',
  },
};
