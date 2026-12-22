// Lot g3 : écosystème et ouverture. Migrations 132 (webhooks, SSO, caches serveur) et 133 (journal).
// Aucun partenaire ni annonce de marketplace n'est seedé : ces caches viennent du serveur et sont vides par défaut.
export const MIGRATION_132_G3 = `
CREATE TABLE IF NOT EXISTS g3_webhooks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  events TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g3_sso (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  protocol TEXT NOT NULL CHECK (protocol IN ('oidc','saml','lti')),
  issuer TEXT NOT NULL,
  client_id TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted')),
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, protocol)
);
CREATE TABLE IF NOT EXISTS g3_partners (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'other',
  url TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g3_market_listings (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  pack_id TEXT,
  price_amount REAL,
  price_currency TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);
`;
export const MIGRATION_133_G3 = `
CREATE TABLE IF NOT EXISTS g3_audit (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  domain TEXT NOT NULL CHECK (domain IN ('guardian','school','ecosystem')),
  action TEXT NOT NULL,
  ref TEXT,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_g3_audit_user ON g3_audit(user_id, at);
`;
