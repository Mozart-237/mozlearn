import type { DbModule } from './types';
import { MIGRATION_180_L, MIGRATION_181_L, MIGRATION_182_L } from '../../features/lotl/schema';

// Lot l (matières en structure, documents, frais, typologie des erreurs, préparation physique). Versions réservées : 180 à 189. Aucune donnée de départ.
export const module_l: DbModule = {
  id: 'l',
  migrations: [{ version: 180, sql: MIGRATION_180_L }, { version: 181, sql: MIGRATION_181_L }, { version: 182, sql: MIGRATION_182_L }],
  seeds: [],
  userTables: [
    { table: 'l_doc_drafts', where: 'user_id = ?' },
    { table: 'l_fee_notes', where: 'user_id = ?' },
    { table: 'l_physical_log', where: 'user_id = ?' },
    { table: 'l_error_override', where: 'user_id = ?' },
  ],
  conflicts: {},
};
