// Lot g1 : communauté et sécurité des échanges. Migrations 110 et 111 (additives : tables neuves uniquement).
// Aucun nom réel : seul le pseudonyme circule. Les messages d'autres personnes ne viennent que du serveur (cache g1_posts, mine = 0).
export const MIGRATION_110_G1 = `
CREATE TABLE IF NOT EXISTS g1_profile (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  pseudonym TEXT NOT NULL,
  rules_version INTEGER,
  rules_accepted_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g1_groups (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('exam','city','university')),
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  sync_state TEXT NOT NULL DEFAULT 'queued' CHECK (sync_state IN ('queued','sent')),
  created_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_id, kind, name_key)
);
CREATE TABLE IF NOT EXISTS g1_posts (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  group_id TEXT,
  parent_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('post','question','answer')),
  author_pseudonym TEXT NOT NULL,
  mine INTEGER NOT NULL DEFAULT 1,
  title TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','held')),
  flags TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_g1_posts_owner ON g1_posts(owner_user_id, group_id, created_at);
CREATE INDEX IF NOT EXISTS idx_g1_posts_parent ON g1_posts(parent_id);
`;
export const MIGRATION_111_G1 = `
CREATE TABLE IF NOT EXISTS g1_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_kind TEXT NOT NULL CHECK (target_kind IN ('post','pseudonym')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam','insult','personal','scam','minor','other')),
  note TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent')),
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g1_blocks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pseudonym TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, pseudonym)
);
CREATE TABLE IF NOT EXISTS g1_hidden (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, post_id)
);
CREATE TABLE IF NOT EXISTS g1_mod_queue (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','released','deleted')),
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g1_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_g1_actions ON g1_actions(user_id, action, at);
CREATE TABLE IF NOT EXISTS g1_dm (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  peer_pseudonym TEXT NOT NULL,
  peer_kind TEXT NOT NULL CHECK (peer_kind IN ('unknown','adult','minor_peer')),
  direction TEXT NOT NULL CHECK (direction IN ('out','in')),
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent')),
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_g1_dm ON g1_dm(user_id, peer_pseudonym, created_at);
`;
