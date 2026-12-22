import type { DbModule } from './types';
import { MIGRATION_70_D1 } from '../../features/mock/schema';

// Lot d1 (entraînement et évaluation). Versions de migration réservées : 70 à 79.
export const module_d1: DbModule = {
  id: 'd1',
  migrations: [{ version: 70, sql: MIGRATION_70_D1 }],
  seeds: [],
  userTables: [
    { table: 'd1_mock_sessions', where: 'user_id = ?' },
    { table: 'd1_mock_papers', where: 'session_id IN (SELECT id FROM d1_mock_sessions WHERE user_id = ?)' },
    { table: 'd1_mock_events', where: 'session_id IN (SELECT id FROM d1_mock_sessions WHERE user_id = ?)' },
    { table: 'd1_apt_runs', where: 'user_id = ?' },
    { table: 'd1_remedial', where: 'user_id = ?' },
  ],
  conflicts: {
    d1_mock_sessions: 'last_write_wins',
    d1_apt_runs: 'last_write_wins',
    d1_remedial: 'last_write_wins',
    d1_question_quality: 'server_wins',
  },
};
