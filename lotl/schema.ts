// Lot l : migrations 180 (brouillons de documents), 181 (frais et préparation physique saisis par l'utilisateur), 182 (correction de la typologie d'erreurs).
export const MIGRATION_180_L = `
CREATE TABLE IF NOT EXISTS l_doc_drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('letter','cv','request')),
  fields TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_id, kind)
);
`;
export const MIGRATION_181_L = `
CREATE TABLE IF NOT EXISTS l_fee_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_label TEXT NOT NULL,
  amount_text TEXT,
  channel TEXT,
  reference TEXT,
  paid_on TEXT,
  receipt_kept INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS l_physical_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_label TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT NOT NULL,
  better TEXT NOT NULL DEFAULT 'higher' CHECK (better IN ('higher','lower')),
  note TEXT,
  done_on TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
`;
export const MIGRATION_182_L = `
CREATE TABLE IF NOT EXISTS l_error_override (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answer_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('careless','gap','time')),
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, answer_id)
);
`;
