// Lot i : monétisation et paiements. Migrations 150 (plans, paiements, journal) et 151 (reçus, remboursements, file, fraude, codes).
// Aucun prix : les plans viennent du serveur ou d'une configuration saisie par le propriétaire ; les lignes « exemple » n'ont pas de prix.
export const MIGRATION_150_I = `
CREATE TABLE IF NOT EXISTS i_plans (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  price_amount REAL,
  price_currency TEXT,
  country TEXT,
  exam_date INTEGER,
  example INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'config' CHECK (source IN ('config','server','example')),
  fetched_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS i_payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idem_key TEXT NOT NULL UNIQUE,
  plan_id TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('mobile_money','card','voucher','agent','operator_bill')),
  operator TEXT,
  phone_hint TEXT,
  payer_kind TEXT NOT NULL DEFAULT 'self' CHECK (payer_kind IN ('self','third_party')),
  state TEXT NOT NULL DEFAULT 'created' CHECK (state IN ('created','pending','confirmed','failed','expired','cancelled','refunded','disputed')),
  amount REAL,
  currency TEXT,
  external_ref TEXT,
  simulated INTEGER NOT NULL DEFAULT 0,
  granted INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_i_payments_user ON i_payments(user_id, created_at);
CREATE TABLE IF NOT EXISTS i_payment_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id TEXT NOT NULL REFERENCES i_payments(id) ON DELETE CASCADE,
  from_state TEXT,
  to_state TEXT NOT NULL,
  source TEXT NOT NULL,
  at INTEGER NOT NULL DEFAULT 0
);
`;
export const MIGRATION_151_I = `
CREATE TABLE IF NOT EXISTS i_receipts (
  payment_id TEXT PRIMARY KEY REFERENCES i_payments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  number TEXT,
  signature TEXT NOT NULL,
  payload TEXT NOT NULL,
  form_ok INTEGER NOT NULL DEFAULT 0,
  valid_until INTEGER,
  issued_at INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS i_refunds (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES i_payments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT,
  state TEXT NOT NULL DEFAULT 'requested' CHECK (state IN ('requested','sent','approved','rejected')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS i_queue (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payment_id TEXT NOT NULL REFERENCES i_payments(id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS i_fraud (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS i_promos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('accepted','rejected','pending')),
  label TEXT,
  trial INTEGER NOT NULL DEFAULT 0,
  simulated INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_id, code)
);
`;
