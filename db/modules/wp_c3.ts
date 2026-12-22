import type { DbModule } from './types';
import { C3_USER_TABLES, MIGRATION_60_TOOLS, MIGRATION_61_TOOLS2 } from '../../features/tools/schema';
import { GLOSSARY_CATEGORY, GLOSSARY_IDS, GLOSSARY_SEED_VERSION } from '../../features/tools/glossary';
import { getMessages } from '../../i18n';

// Lot c3 (outils d'étude : calculatrice, équations, tableau blanc, convertisseur, glossaire, Pomodoro, audio).
// Versions de migration réservées : 60 à 69.
export const module_c3: DbModule = {
  id: 'c3',
  migrations: [
    { version: 60, sql: MIGRATION_60_TOOLS },
    { version: 61, sql: MIGRATION_61_TOOLS2 },
  ],
  seeds: [{
    id: 'c3_glossary',
    version: GLOSSARY_SEED_VERSION,
    // Termes de base en 4 langues, reviewed = 0 (non relus). Idempotent ; ne touche jamais aux données de l'élève.
    async run(db, now) {
      for (const id of GLOSSARY_IDS) {
        const term: Record<string, string> = {}, def: Record<string, string> = {};
        for (const lang of ['fr', 'en', 'ar', 'pt'] as const) {
          const w = getMessages(lang).wp_c3;
          term[lang] = (w.gloss as Record<string, string>)[id];
          def[lang] = (w.glossDef as Record<string, string>)[id];
        }
        await db.runAsync(
          `INSERT INTO c3_glossary (id, category, term_i18n, definition_i18n, reviewed, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)
           ON CONFLICT(id) DO UPDATE SET category = excluded.category, term_i18n = excluded.term_i18n, definition_i18n = excluded.definition_i18n, updated_at = excluded.updated_at`,
          [`c3_gl_${id}`, GLOSSARY_CATEGORY[id], JSON.stringify(term), JSON.stringify(def), now, now]);
      }
    },
  }],
  userTables: C3_USER_TABLES.map((table) => ({ table, where: 'user_id = ?' })),
  conflicts: { c3_calc_history: 'last_write_wins', c3_boards: 'last_write_wins', c3_equations: 'last_write_wins', c3_prefs: 'last_write_wins', c3_pomodoro: 'merge_progress' },
};
