// Lot e : intelligence artificielle. Migration 90 (additive : tables neuves uniquement).
// Les conversations et messages utilisent les tables du socle (ai_conversations, ai_messages) ; les métadonnées
// (mode local/serveur, sources citées, avis « généré par IA ») sont dans e_ai_msg_meta.
export const MIGRATION_90_E = `
CREATE TABLE IF NOT EXISTS e_ai_msg_meta (
  message_id TEXT PRIMARY KEY REFERENCES ai_messages(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('local','remote','refusal')),
  ai_generated INTEGER NOT NULL DEFAULT 0,
  model TEXT,
  sources TEXT NOT NULL DEFAULT '[]',
  notices TEXT NOT NULL DEFAULT '[]',
  cached INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS e_ai_audit (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  conversation_id TEXT,
  event TEXT NOT NULL,
  detail TEXT,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_e_audit_user ON e_ai_audit(user_id, created_at);
CREATE TABLE IF NOT EXISTS e_ai_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('wrong','biased','inappropriate','no_source','other')),
  note TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','sent')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS e_ai_cache (
  cache_key TEXT PRIMARY KEY,
  response TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS e_ai_generated (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('qcm','flashcards','lesson','plan')),
  template_id TEXT NOT NULL,
  template_version INTEGER NOT NULL,
  title TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed INTEGER NOT NULL DEFAULT 0,
  topic_id TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
`;
