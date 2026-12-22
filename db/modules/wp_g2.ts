import type { DbModule } from './types';
import { MIGRATION_120_G2, MIGRATION_121_G2 } from '../../features/tutoring/schema';

// Lot g2 (tutorat, classes virtuelles, mentorat). Versions de migration réservées : 120 à 129.
// Aucune donnée de départ : aucun faux tuteur, avis, tarif ou mentor.
export const module_g2: DbModule = {
  id: 'g2',
  migrations: [{ version: 120, sql: MIGRATION_120_G2 }, { version: 121, sql: MIGRATION_121_G2 }],
  seeds: [],
  userTables: [
    { table: 'g2_bookings', where: 'user_id = ?' },
    { table: 'g2_reviews', where: 'user_id = ?' },
    { table: 'g2_messages', where: 'user_id = ?' },
    { table: 'g2_class_prefs', where: 'user_id = ?' },
    { table: 'g2_mentorship', where: 'user_id = ?' },
  ],
  conflicts: { g2_booking: 'server_wins', g2_review: 'server_wins', g2_message: 'server_wins', g2_mentorship: 'server_wins', g2_class_prefs: 'last_write_wins' },
};
