// Lot d2 : épreuves écrites et orales. Migration 80 (additive : tables neuves uniquement).
// Choix : essay_submissions (socle) exige une question existante (question_id NOT NULL + clé étrangère) ; les sujets
// d2 ne sont pas des lignes de `questions`. Les copies sont donc stockées dans d2_essays (voir docs/integration/d2.md).
export const MIGRATION_80_D2 = `
CREATE TABLE IF NOT EXISTS d2_prompts (
  id TEXT PRIMARY KEY,
  skill TEXT NOT NULL CHECK (skill IN ('written','oral')),
  kind TEXT NOT NULL,
  title_i18n TEXT NOT NULL,
  statement_i18n TEXT NOT NULL,
  words_target INTEGER,
  duration_min INTEGER,
  prep_sec INTEGER,
  speak_sec INTEGER,
  rubric_id TEXT,
  is_example INTEGER NOT NULL DEFAULT 1,
  reviewed INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS d2_rubrics (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  criteria TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'generic' CHECK (source IN ('generic','user','pack')),
  max_score REAL,
  verified INTEGER NOT NULL DEFAULT 0,
  reviewed INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS d2_essays (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  prompt_id TEXT,
  custom_title TEXT,
  kind TEXT NOT NULL DEFAULT 'dissertation',
  plan TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  words_target INTEGER,
  time_limit_sec INTEGER,
  elapsed_sec INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','self_graded')),
  rubric_id TEXT,
  self_scores TEXT,
  self_percent REAL,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  submitted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_d2_essays_user ON d2_essays(user_id, updated_at);
CREATE TABLE IF NOT EXISTS d2_review_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  essay_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('tutor','peer')),
  status TEXT NOT NULL DEFAULT 'simulated' CHECK (status IN ('simulated','sent','done')),
  response TEXT,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS d2_oral_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  prompt_id TEXT,
  custom_title TEXT,
  kind TEXT NOT NULL DEFAULT 'interview',
  prep_sec INTEGER NOT NULL DEFAULT 0,
  speak_sec INTEGER NOT NULL DEFAULT 0,
  elapsed_sec INTEGER NOT NULL DEFAULT 0,
  recording TEXT NOT NULL DEFAULT 'none' CHECK (recording IN ('none','unavailable')),
  rubric_id TEXT,
  self_scores TEXT,
  self_percent REAL,
  notes TEXT,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_d2_oral_user ON d2_oral_sessions(user_id, created_at);
`;
