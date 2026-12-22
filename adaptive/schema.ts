// Lot c2 : schémas SQL (migrations 50 et 51). Tables propres au lot ; xp_events, badges, user_badges, user_streaks viennent du socle.
const U = 'user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE';
const TS = 'created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0';

export const MIGRATION_50_ADAPTIVE = `
CREATE TABLE IF NOT EXISTS c2_memos (
  id TEXT PRIMARY KEY, ${U}, title TEXT NOT NULL, formula TEXT NOT NULL DEFAULT '', note TEXT, topic_id TEXT,
  pinned INTEGER NOT NULL DEFAULT 0, ${TS}
);
CREATE INDEX IF NOT EXISTS idx_c2_memos_user ON c2_memos(user_id, pinned);
CREATE TABLE IF NOT EXISTS c2_special_tasks (
  id TEXT PRIMARY KEY, ${U}, plan TEXT NOT NULL, tpl_key TEXT NOT NULL, due_date TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0, ${TS}
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_c2_special_tpl ON c2_special_tasks(user_id, plan, tpl_key);
`;

export const MIGRATION_51_GAMIFY = `
CREATE TABLE IF NOT EXISTS c2_method_done (
  id TEXT PRIMARY KEY, ${U}, item_id TEXT NOT NULL, done_at INTEGER NOT NULL DEFAULT 0, ${TS}
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_c2_method_item ON c2_method_done(user_id, item_id);
CREATE TABLE IF NOT EXISTS c2_challenges (
  id TEXT PRIMARY KEY, ${U}, tpl TEXT NOT NULL, week_start TEXT NOT NULL, target INTEGER NOT NULL,
  claimed_at INTEGER, ${TS}
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_c2_challenge_week ON c2_challenges(user_id, tpl, week_start);
`;

export const C2_USER_TABLES = ['c2_memos', 'c2_special_tasks', 'c2_method_done', 'c2_challenges'];
export const C2_SEED_VERSION = 1;
