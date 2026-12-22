// Migrations versionnées : ne JAMAIS modifier une migration publiée, en ajouter une nouvelle.
export const migrations = [
  {
    version: 1,
    name: 'identite',
    sql: `
CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT UNIQUE, phone TEXT UNIQUE, display_name TEXT, birth_year INTEGER,
  country TEXT, is_minor INTEGER NOT NULL DEFAULT 0, guardian_verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, last_seen_at INTEGER);
CREATE TABLE user_roles(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL,
  granted_at INTEGER NOT NULL, PRIMARY KEY(user_id, role));
CREATE TABLE otps(id TEXT PRIMARY KEY, target_hash TEXT NOT NULL, kind TEXT NOT NULL, purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used_at INTEGER,
  created_at INTEGER NOT NULL, meta TEXT);
CREATE INDEX otps_target ON otps(target_hash, purpose, created_at);
CREATE TABLE sessions(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT, label TEXT, platform TEXT, created_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL,
  revoked_at INTEGER, refresh_hash TEXT NOT NULL, prev_refresh_hash TEXT, refresh_expires_at INTEGER NOT NULL);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_refresh ON sessions(refresh_hash);
CREATE TABLE audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, actor_id TEXT, action TEXT NOT NULL,
  target TEXT, meta TEXT, prev_hash TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE user_days(user_id TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY(user_id, day));
CREATE TABLE consents(user_id TEXT NOT NULL, purpose TEXT NOT NULL, granted INTEGER NOT NULL, ts INTEGER NOT NULL,
  PRIMARY KEY(user_id, purpose));
CREATE TABLE guardian_links(id TEXT PRIMARY KEY, child_id TEXT NOT NULL, contact_hash TEXT NOT NULL, kind TEXT NOT NULL,
  guardian_name TEXT, guardian_user_id TEXT, status TEXT NOT NULL, created_at INTEGER NOT NULL, verified_at INTEGER);
CREATE TABLE abuse_events(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, kind TEXT NOT NULL,
  subject TEXT NOT NULL, meta TEXT);
CREATE INDEX abuse_kind ON abuse_events(kind, ts);
`,
  },
  {
    version: 2,
    name: 'synchro',
    sql: `
CREATE TABLE sync_ops(user_id TEXT NOT NULL, op_id TEXT NOT NULL, result TEXT NOT NULL, ts INTEGER NOT NULL,
  PRIMARY KEY(user_id, op_id));
CREATE TABLE sync_records(seq INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, entity TEXT NOT NULL,
  entity_id TEXT NOT NULL, op TEXT NOT NULL, record TEXT, server_time INTEGER NOT NULL,
  UNIQUE(user_id, entity, entity_id));
CREATE INDEX sync_user_seq ON sync_records(user_id, seq);
`,
  },
  {
    version: 3,
    name: 'catalogue',
    sql: `
CREATE TABLE exams(id TEXT PRIMARY KEY, country TEXT NOT NULL, name TEXT NOT NULL, level TEXT, description TEXT,
  source_url TEXT, verified INTEGER NOT NULL DEFAULT 0, verified_by TEXT, updated_at INTEGER NOT NULL);
CREATE TABLE exam_editions(id TEXT PRIMARY KEY, exam_id TEXT NOT NULL REFERENCES exams(id), year INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned', verified INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
  UNIQUE(exam_id, year));
CREATE TABLE exam_events(id TEXT PRIMARY KEY, exam_id TEXT NOT NULL REFERENCES exams(id), edition_id TEXT,
  kind TEXT NOT NULL, date TEXT NOT NULL, label TEXT, source TEXT, verified INTEGER NOT NULL DEFAULT 0,
  verified_by TEXT, updated_at INTEGER NOT NULL);
CREATE TABLE exam_event_history(id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL, old_date TEXT,
  new_date TEXT NOT NULL, source TEXT, actor_id TEXT, ts INTEGER NOT NULL);
CREATE TABLE catalog_reports(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, exam_id TEXT, kind TEXT NOT NULL, field TEXT,
  message TEXT NOT NULL, link TEXT, status TEXT NOT NULL DEFAULT 'open', handled_by TEXT, created_at INTEGER NOT NULL);
`,
  },
  {
    version: 4,
    name: 'cms',
    sql: `
CREATE TABLE licenses(id TEXT PRIMARY KEY, name TEXT NOT NULL, holder TEXT NOT NULL, terms TEXT, scope TEXT,
  valid_from TEXT, valid_until TEXT, evidence_url TEXT, created_by TEXT, created_at INTEGER NOT NULL);
CREATE TABLE cms_items(id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, lang TEXT NOT NULL,
  subject TEXT, exam TEXT, license_id TEXT, status TEXT NOT NULL DEFAULT 'draft', current_version INTEGER NOT NULL,
  published_version INTEGER, created_by TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE cms_versions(item_id TEXT NOT NULL REFERENCES cms_items(id), version INTEGER NOT NULL, body TEXT NOT NULL,
  sources TEXT NOT NULL DEFAULT '[]', created_by TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(item_id, version));
CREATE TABLE cms_reviews(id INTEGER PRIMARY KEY AUTOINCREMENT, item_id TEXT NOT NULL, version INTEGER NOT NULL,
  reviewer_id TEXT NOT NULL, decision TEXT NOT NULL, note TEXT, created_at INTEGER NOT NULL,
  UNIQUE(item_id, version, reviewer_id));
`,
  },
  {
    version: 5,
    name: 'packs',
    sql: `
CREATE TABLE packs(id TEXT PRIMARY KEY, title TEXT NOT NULL, lang TEXT NOT NULL, scope_subject TEXT NOT NULL,
  scope_exam TEXT, access TEXT NOT NULL DEFAULT 'free', includes TEXT NOT NULL DEFAULT '[]', current_version INTEGER NOT NULL DEFAULT 0, priority INTEGER NOT NULL DEFAULT 100,
  stars INTEGER NOT NULL DEFAULT 3, withdrawn INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL);
CREATE TABLE pack_versions(pack_id TEXT NOT NULL REFERENCES packs(id), version INTEGER NOT NULL, checksum TEXT NOT NULL,
  size_bytes INTEGER NOT NULL, manifest TEXT NOT NULL, reviewed INTEGER NOT NULL DEFAULT 0, created_by TEXT,
  created_at INTEGER NOT NULL, PRIMARY KEY(pack_id, version));
CREATE TABLE pack_files(pack_id TEXT NOT NULL, version INTEGER NOT NULL, path TEXT NOT NULL, data BLOB NOT NULL,
  size INTEGER NOT NULL, sha256 TEXT NOT NULL, PRIMARY KEY(pack_id, version, path));
`,
  },
  {
    version: 6,
    name: 'paiements',
    sql: `
CREATE TABLE plans(id TEXT PRIMARY KEY, kind TEXT NOT NULL, code TEXT NOT NULL, title TEXT NOT NULL, price_amount REAL,
  price_currency TEXT, country TEXT NOT NULL DEFAULT '*', exam_date TEXT, duration_days INTEGER, active INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL);
CREATE TABLE payments(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, plan_id TEXT NOT NULL, idem_key TEXT NOT NULL,
  method TEXT NOT NULL, operator TEXT, phone_last2 TEXT, payer_kind TEXT NOT NULL DEFAULT 'self', state TEXT NOT NULL,
  external_ref TEXT, amount REAL, currency TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  confirmed_at INTEGER, UNIQUE(user_id, idem_key));
CREATE UNIQUE INDEX payments_ref ON payments(external_ref) WHERE external_ref IS NOT NULL;
CREATE TABLE payment_events(event_id TEXT PRIMARY KEY, payment_id TEXT, type TEXT NOT NULL, outcome TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE entitlements(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, plan_id TEXT NOT NULL, payment_id TEXT UNIQUE,
  granted_at INTEGER NOT NULL, valid_until INTEGER, revoked_at INTEGER);
CREATE INDEX entitlements_user ON entitlements(user_id);
CREATE TABLE refund_requests(id TEXT PRIMARY KEY, payment_id TEXT NOT NULL, user_id TEXT NOT NULL, reason TEXT,
  status TEXT NOT NULL DEFAULT 'requested', created_at INTEGER NOT NULL, handled_by TEXT);
CREATE TABLE promos(code TEXT PRIMARY KEY, label TEXT NOT NULL, trial_days INTEGER, active INTEGER NOT NULL DEFAULT 1,
  expires_at INTEGER);
`,
  },
  {
    version: 7,
    name: 'notifications_support',
    sql: `
CREATE TABLE push_tokens(user_id TEXT NOT NULL, token TEXT NOT NULL, platform TEXT NOT NULL, created_at INTEGER NOT NULL,
  PRIMARY KEY(user_id, token));
CREATE TABLE notif_prefs(user_id TEXT PRIMARY KEY, prefs TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE notifications(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, channel TEXT NOT NULL, category TEXT NOT NULL,
  title TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE tickets(id TEXT PRIMARY KEY, ref TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL, category TEXT NOT NULL,
  subject TEXT NOT NULL, body TEXT NOT NULL, report TEXT, status TEXT NOT NULL DEFAULT 'open', assignee TEXT,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE ticket_messages(id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id TEXT NOT NULL, author_id TEXT NOT NULL,
  staff INTEGER NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE kb_articles(id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, lang TEXT NOT NULL, title TEXT NOT NULL,
  body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft', updated_by TEXT, updated_at INTEGER NOT NULL);
CREATE TABLE service_status(id INTEGER PRIMARY KEY CHECK(id=1), state TEXT NOT NULL, message TEXT, updated_at INTEGER NOT NULL);
`,
  },
  {
    version: 8,
    name: 'analytique_pilotage',
    sql: `
CREATE TABLE analytics_events(id INTEGER PRIMARY KEY AUTOINCREMENT, anon_id TEXT NOT NULL, lang TEXT, name TEXT NOT NULL,
  props TEXT NOT NULL, hour INTEGER NOT NULL, received_at INTEGER NOT NULL);
CREATE TABLE nps_responses(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, score INTEGER NOT NULL, comment TEXT, created_at INTEGER NOT NULL);
CREATE TABLE flags(key TEXT PRIMARY KEY, description TEXT, enabled INTEGER NOT NULL DEFAULT 0, rollout_percent INTEGER NOT NULL DEFAULT 100,
  countries TEXT NOT NULL DEFAULT '[]', updated_by TEXT, updated_at INTEGER NOT NULL);
CREATE TABLE experiments(key TEXT PRIMARY KEY, description TEXT, variants TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'running',
  created_at INTEGER NOT NULL);
CREATE TABLE experiment_events(id INTEGER PRIMARY KEY AUTOINCREMENT, exp_key TEXT NOT NULL, variant TEXT NOT NULL,
  subject TEXT NOT NULL, kind TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX exp_events ON experiment_events(exp_key, kind);
`,
  },
  {
    version: 9,
    name: 'ia',
    sql: `
CREATE TABLE ai_cache(key TEXT PRIMARY KEY, answer TEXT NOT NULL, model TEXT, created_at INTEGER NOT NULL, hits INTEGER NOT NULL DEFAULT 0);
CREATE TABLE ai_log(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, day TEXT NOT NULL, prompt_hash TEXT NOT NULL,
  status TEXT NOT NULL, cached INTEGER NOT NULL DEFAULT 0, model TEXT, ts INTEGER NOT NULL);
CREATE INDEX ai_log_user_day ON ai_log(user_id, day);
CREATE TABLE ai_reports(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, reason TEXT NOT NULL, note TEXT, status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL);
`,
  },
  {
    version: 10,
    name: 'communaute_tutorat',
    sql: `
CREATE TABLE posts(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, group_id TEXT, parent TEXT, title TEXT,
  body TEXT NOT NULL, status TEXT NOT NULL, flags TEXT, created_at INTEGER NOT NULL, decided_by TEXT);
CREATE INDEX posts_feed ON posts(status, created_at);
CREATE TABLE community_reports(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL,
  reason TEXT NOT NULL, note TEXT, status TEXT NOT NULL DEFAULT 'open', escalated INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE tutors(id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE, pseudonym TEXT NOT NULL, subjects TEXT NOT NULL, bio TEXT,
  rate_amount REAL, rate_currency TEXT, verification TEXT NOT NULL DEFAULT 'unverified', verified_by TEXT, created_at INTEGER NOT NULL);
CREATE TABLE bookings(id TEXT PRIMARY KEY, tutor_id TEXT NOT NULL, user_id TEXT NOT NULL, subject TEXT, start_at INTEGER NOT NULL,
  duration_min INTEGER NOT NULL, trial INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'requested', created_at INTEGER NOT NULL);
CREATE TABLE tutor_reviews(id TEXT PRIMARY KEY, tutor_id TEXT NOT NULL, booking_id TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL,
  rating INTEGER NOT NULL, comment TEXT, created_at INTEGER NOT NULL);
CREATE TABLE tutor_messages(id TEXT PRIMARY KEY, tutor_id TEXT NOT NULL, user_id TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE mentorships(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, role TEXT NOT NULL, exam TEXT, subject TEXT, note TEXT,
  status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL);
`,
  },
  {
    version: 11,
    name: 'ecole',
    sql: `
CREATE TABLE classes(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, level TEXT, code TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL);
CREATE TABLE class_members(class_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, joined_at INTEGER NOT NULL,
  PRIMARY KEY(class_id, user_id));
CREATE TABLE assignments(id TEXT PRIMARY KEY, class_id TEXT NOT NULL, title TEXT NOT NULL, kind TEXT NOT NULL, ref_id TEXT, due_at INTEGER,
  created_at INTEGER NOT NULL);
CREATE TABLE assignment_progress(assignment_id TEXT NOT NULL, user_id TEXT NOT NULL, percent REAL NOT NULL, done INTEGER NOT NULL,
  updated_at INTEGER NOT NULL, PRIMARY KEY(assignment_id, user_id));
`,
  },
];
