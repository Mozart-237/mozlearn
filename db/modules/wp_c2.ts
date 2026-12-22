import type { DbModule } from './types';
import { C2_SEED_VERSION, C2_USER_TABLES, MIGRATION_50_ADAPTIVE, MIGRATION_51_GAMIFY } from '../../features/adaptive/schema';
import { BADGES } from '../../features/gamify/logic';
import { getMessages } from '../../i18n';

// Lot c2 (parcours adaptatif, gamification, méthodologie). Versions de migration réservées : 50 à 59.
export const module_c2: DbModule = {
  id: 'c2',
  migrations: [
    { version: 50, sql: MIGRATION_50_ADAPTIVE },
    { version: 51, sql: MIGRATION_51_GAMIFY },
  ],
  seeds: [{
    id: 'c2_badges',
    version: C2_SEED_VERSION,
    // Définitions de badges (noms et descriptions en 4 langues) ; aucune donnée personnelle.
    async run(db, now) {
      void now;
      for (const b of BADGES) {
        const name: Record<string, string> = {}, desc: Record<string, string> = {};
        for (const lang of ['fr', 'en', 'ar', 'pt'] as const) {
          const w = getMessages(lang).wp_c2;
          name[lang] = (w.badges as Record<string, string>)[b.code];
          desc[lang] = (w.badgesDesc as Record<string, string>)[b.code];
        }
        await db.runAsync(
          `INSERT INTO badges (id, code, name_i18n, description_i18n, icon) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name_i18n = excluded.name_i18n, description_i18n = excluded.description_i18n, icon = excluded.icon`,
          [`c2_badge_${b.code}`, `c2_${b.code}`, JSON.stringify(name), JSON.stringify(desc), b.icon]);
      }
    },
  }],
  userTables: C2_USER_TABLES.map((table) => ({ table, where: 'user_id = ?' })),
  conflicts: { c2_memos: 'last_write_wins', c2_special_tasks: 'last_write_wins', c2_method_done: 'merge_progress', c2_challenges: 'last_write_wins' },
};
