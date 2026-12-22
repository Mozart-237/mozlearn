// Lot g3 : espace parent / tuteur légal. Migration 130 (additive).
// Un lien relie un enfant (utilisateur local) à un parent ; il n'est actif qu'avec les accords requis.
// Aucune donnée n'est partagée par défaut : chaque catégorie (g3_shares) est activée explicitement et révocable.
export const MIGRATION_130_G3 = `
CREATE TABLE IF NOT EXISTS g3_links (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guardian_label TEXT NOT NULL DEFAULT '',
  code TEXT NOT NULL,
  child_minor INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited','active','revoked')),
  child_consent_at INTEGER,
  guardian_consent_at INTEGER,
  guardian_consent_source TEXT CHECK (guardian_consent_source IN ('declared','server')),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_g3_links_code ON g3_links(code);
CREATE INDEX IF NOT EXISTS idx_g3_links_child ON g3_links(child_id);
CREATE TABLE IF NOT EXISTS g3_shares (
  link_id TEXT NOT NULL REFERENCES g3_links(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('progress','time','weekly_report','alerts')),
  enabled INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (link_id, scope)
);
CREATE TABLE IF NOT EXISTS g3_screen_rules (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_limit_min INTEGER CHECK (daily_limit_min IS NULL OR (daily_limit_min BETWEEN 15 AND 720)),
  quiet_start_min INTEGER CHECK (quiet_start_min IS NULL OR (quiet_start_min BETWEEN 0 AND 1439)),
  quiet_end_min INTEGER CHECK (quiet_end_min IS NULL OR (quiet_end_min BETWEEN 0 AND 1439)),
  inactivity_days INTEGER CHECK (inactivity_days IS NULL OR (inactivity_days BETWEEN 1 AND 30)),
  set_by TEXT NOT NULL DEFAULT 'child' CHECK (set_by IN ('child','guardian')),
  updated_at INTEGER NOT NULL DEFAULT 0
);
`;
