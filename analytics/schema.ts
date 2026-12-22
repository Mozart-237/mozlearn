// Lot f : suivi, analytique, impact et gouvernance. Migration 100 (additive : tables neuves uniquement).
// L'analytique d'usage ne part jamais sans consentement explicite : f_events est une file LOCALE ; le serveur ne reçoit
// que des événements sans identifiant utilisateur (voir features/analytics/events.ts et docs/api/f.md).
export const MIGRATION_100_F = `
CREATE TABLE IF NOT EXISTS f_goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('minutes_week','answers_week','active_days_week','accuracy_pct','custom')),
  target REAL NOT NULL,
  current REAL NOT NULL DEFAULT 0,
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','done','archived')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_f_goals_user ON f_goals(user_id, status);
CREATE TABLE IF NOT EXISTS f_milestones (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES f_goals(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_date TEXT,
  done_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_f_milestones_goal ON f_milestones(goal_id);
CREATE TABLE IF NOT EXISTS f_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period TEXT NOT NULL CHECK (period IN ('week','month')),
  start_day TEXT NOT NULL,
  end_day TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_f_reports_user ON f_reports(user_id, created_at);
CREATE TABLE IF NOT EXISTS f_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER,
  transport TEXT
);
CREATE INDEX IF NOT EXISTS idx_f_events_user ON f_events(user_id, sent_at);
CREATE TABLE IF NOT EXISTS f_consents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  granted INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_f_consents_user ON f_consents(user_id, purpose, created_at);
CREATE TABLE IF NOT EXISTS f_decisions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('data','algorithm','content','privacy','other')),
  title TEXT NOT NULL,
  rationale TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_f_decisions_user ON f_decisions(user_id, created_at);
`;
