import type { DbModule } from './types';
import { MIGRATION_90_E } from '../../features/ai/schema';

// Lot e (intelligence artificielle). Versions de migration réservées : 90 à 99.
// Aucune donnée de départ : le lot n'invente aucun contenu (les réponses locales citent le contenu déjà en base).
// ai_conversations / ai_messages sont déjà exportées et effacées par le socle (features/privacy).
export const module_e: DbModule = {
  id: 'e',
  migrations: [{ version: 90, sql: MIGRATION_90_E }],
  seeds: [],
  userTables: [
    { table: 'e_ai_audit', where: 'user_id = ?' },
    { table: 'e_ai_reports', where: 'user_id = ?' },
    { table: 'e_ai_generated', where: 'user_id = ?' },
    { table: 'e_ai_msg_meta', where: 'message_id IN (SELECT m.id FROM ai_messages m JOIN ai_conversations c ON c.id = m.conversation_id WHERE c.user_id = ?)' },
  ],
  conflicts: {
    e_ai_reports: 'server_wins',
    e_ai_generated: 'last_write_wins',
  },
};
