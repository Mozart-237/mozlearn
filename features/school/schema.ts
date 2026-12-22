// Lot g3 : espace école / enseignant. Migration 131 (additive). Aucun élève, aucune école n'est jamais créé localement :
// les effectifs et agrégats viennent du serveur (cache g3_class_stats) et restent agrégés.
export const MIGRATION_131_G3 = `
CREATE TABLE IF NOT EXISTS g3_classes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  level TEXT,
  code TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','active','archived')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g3_assignments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES g3_classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'other' CHECK (kind IN ('lesson','exercise','test','other')),
  ref_id TEXT,
  due_at INTEGER,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','closed')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_g3_assignments_class ON g3_assignments(class_id, due_at);
CREATE TABLE IF NOT EXISTS g3_class_stats (
  class_id TEXT NOT NULL REFERENCES g3_classes(id) ON DELETE CASCADE,
  assignment_id TEXT NOT NULL DEFAULT '',
  member_count INTEGER NOT NULL,
  done_count INTEGER NOT NULL,
  avg_percent REAL,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (class_id, assignment_id)
);
CREATE TABLE IF NOT EXISTS g3_memberships (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','joined','left')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
`;
