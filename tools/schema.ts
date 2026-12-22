// Lot c3 : schémas SQL (migrations 60 et 61).
const U = 'user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE';
const TS = 'created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0';

export const MIGRATION_60_TOOLS = `
CREATE TABLE IF NOT EXISTS c3_calc_history (
  id TEXT PRIMARY KEY, ${U}, expr TEXT NOT NULL, result TEXT NOT NULL, ${TS}
);
CREATE INDEX IF NOT EXISTS idx_c3_calc_user ON c3_calc_history(user_id, created_at);
CREATE TABLE IF NOT EXISTS c3_boards (
  id TEXT PRIMARY KEY, ${U}, title TEXT NOT NULL DEFAULT '', strokes TEXT NOT NULL DEFAULT '[]', ${TS}
);
CREATE INDEX IF NOT EXISTS idx_c3_boards_user ON c3_boards(user_id, updated_at);
CREATE TABLE IF NOT EXISTS c3_equations (
  id TEXT PRIMARY KEY, ${U}, title TEXT NOT NULL DEFAULT '', latex TEXT NOT NULL, ${TS}
);
CREATE INDEX IF NOT EXISTS idx_c3_equations_user ON c3_equations(user_id, updated_at);
`;

export const MIGRATION_61_TOOLS2 = `
CREATE TABLE IF NOT EXISTS c3_prefs (
  id TEXT PRIMARY KEY, ${U}, key TEXT NOT NULL, value TEXT NOT NULL, ${TS}
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_c3_prefs_key ON c3_prefs(user_id, key);
CREATE TABLE IF NOT EXISTS c3_pomodoro (
  id TEXT PRIMARY KEY, ${U}, minutes INTEGER NOT NULL, completed_at INTEGER NOT NULL, ${TS}
);
CREATE INDEX IF NOT EXISTS idx_c3_pomodoro_user ON c3_pomodoro(user_id, completed_at);
CREATE TABLE IF NOT EXISTS c3_glossary (
  id TEXT PRIMARY KEY, category TEXT NOT NULL, term_i18n TEXT NOT NULL, definition_i18n TEXT NOT NULL,
  reviewed INTEGER NOT NULL DEFAULT 0, ${TS}
);
`;

export const C3_USER_TABLES = ['c3_calc_history', 'c3_boards', 'c3_equations', 'c3_prefs', 'c3_pomodoro'];
