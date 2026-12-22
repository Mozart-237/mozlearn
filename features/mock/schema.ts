// Migration 70 du lot d1 (plage 70-79) : concours blancs, versions/qualité des questions, tests d'aptitude, rattrapage.
export const MIGRATION_70_D1 = `
CREATE TABLE IF NOT EXISTS d1_mock_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id TEXT NOT NULL REFERENCES exams(id),
  mode TEXT NOT NULL DEFAULT 'strict' CHECK (mode IN ('strict','training')),
  size TEXT NOT NULL DEFAULT 'full' CHECK (size IN ('full','short')),
  seed INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','submitted','abandoned')),
  created_at INTEGER NOT NULL DEFAULT 0,
  finished_at INTEGER,
  average REAL,
  outcome TEXT,
  attempt_id TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS d1_mock_papers (
  session_id TEXT NOT NULL REFERENCES d1_mock_sessions(id) ON DELETE CASCADE,
  paper_id TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','done','expired','skipped')),
  spec TEXT NOT NULL,
  question_ids TEXT NOT NULL DEFAULT '[]',
  part_ids TEXT NOT NULL DEFAULT '[]',
  duration_sec INTEGER NOT NULL DEFAULT 0,
  timer TEXT,
  answers TEXT NOT NULL DEFAULT '{}',
  times TEXT NOT NULL DEFAULT '{}',
  flags TEXT NOT NULL DEFAULT '{}',
  result TEXT,
  grade REAL,
  started_at INTEGER,
  ended_at INTEGER,
  PRIMARY KEY (session_id, paper_id)
);
CREATE TABLE IF NOT EXISTS d1_mock_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES d1_mock_sessions(id) ON DELETE CASCADE,
  paper_id TEXT,
  kind TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_d1_sessions_user ON d1_mock_sessions(user_id, exam_id, created_at);
CREATE INDEX IF NOT EXISTS idx_d1_events_session ON d1_mock_events(session_id, at);
CREATE TABLE IF NOT EXISTS d1_question_versions (
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  snapshot TEXT NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (question_id, version)
);
CREATE TABLE IF NOT EXISTS d1_question_quality (
  question_id TEXT PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','approved','needs_fix','retired')),
  note TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS d1_apt_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  types TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  wrong INTEGER NOT NULL DEFAULT 0,
  blank INTEGER NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 0,
  avg_time_ms INTEGER NOT NULL DEFAULT 0,
  expired INTEGER NOT NULL DEFAULT 0,
  detail TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS d1_remedial (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES d1_mock_sessions(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 15,
  gain REAL NOT NULL DEFAULT 0,
  steps TEXT,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','done')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_d1_remedial_user ON d1_remedial(user_id, status);
`;
