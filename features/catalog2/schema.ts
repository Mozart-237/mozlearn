// Lot b1 : migrations 20 à 22 (plage réservée 20-29). Ne jamais modifier une migration publiée.
export const MIGRATION_20_REFERENCE = `
CREATE TABLE IF NOT EXISTS ex_families (
  code TEXT PRIMARY KEY,
  name_i18n TEXT NOT NULL,
  papers_text TEXT,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ex_bases (
  code TEXT PRIMARY KEY,
  name_i18n TEXT NOT NULL,
  content_text TEXT,
  covers_text TEXT,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ex_matters (
  code TEXT PRIMARY KEY,
  name_i18n TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ex_family_matters (
  matter_code TEXT NOT NULL REFERENCES ex_matters(code) ON DELETE CASCADE,
  family_code TEXT NOT NULL REFERENCES ex_families(code) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('central','partial')),
  PRIMARY KEY (matter_code, family_code)
);
CREATE TABLE IF NOT EXISTS ex_base_links (
  id TEXT PRIMARY KEY,
  base_code TEXT NOT NULL REFERENCES ex_bases(code) ON DELETE CASCADE,
  family_code TEXT REFERENCES ex_families(code) ON DELETE CASCADE,
  exam_id TEXT REFERENCES exams(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('full','partial')),
  note TEXT
);
CREATE INDEX IF NOT EXISTS idx_ex_base_links_exam ON ex_base_links(exam_id);
CREATE TABLE IF NOT EXISTS ex_ext (
  exam_id TEXT PRIMARY KEY REFERENCES exams(id) ON DELETE CASCADE,
  section TEXT NOT NULL DEFAULT 'nat' CHECK (section IN ('ext','nat')),
  kind TEXT NOT NULL DEFAULT 'national' CHECK (kind IN ('national','regional','international')),
  organizer TEXT,
  level_text TEXT,
  popularity INTEGER NOT NULL DEFAULT 1 CHECK (popularity BETWEEN 1 AND 5),
  reliability TEXT NOT NULL DEFAULT 'unknown' CHECK (reliability IN ('confirmed','estimate','unknown')),
  papers_text TEXT,
  cal_text TEXT,
  est_text TEXT,
  zone_text TEXT,
  eligibility_scope TEXT NOT NULL DEFAULT 'host_only',
  sit_mode TEXT NOT NULL DEFAULT 'unknown',
  source_label TEXT,
  last_checked TEXT,
  to_confirm INTEGER NOT NULL DEFAULT 1,
  see_also_exam_id TEXT,
  note TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ex_exam_families (
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  family_code TEXT NOT NULL REFERENCES ex_families(code) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (exam_id, family_code)
);
CREATE TABLE IF NOT EXISTS ex_exam_levels (
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  level TEXT NOT NULL,
  PRIMARY KEY (exam_id, level)
);
CREATE TABLE IF NOT EXISTS ex_exam_countries (
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  iso2 TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('sit','eligible','host')),
  basis TEXT NOT NULL DEFAULT 'listed' CHECK (basis IN ('listed','zone')),
  PRIMARY KEY (exam_id, iso2, role)
);
CREATE TABLE IF NOT EXISTS ex_events (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('reg_open','reg_close','exam','oral','results','other')),
  date_start TEXT NOT NULL,
  date_end TEXT,
  precision TEXT NOT NULL DEFAULT 'day' CHECK (precision IN ('day','month')),
  reliability TEXT NOT NULL DEFAULT 'unknown' CHECK (reliability IN ('confirmed','estimate','unknown')),
  estimate INTEGER NOT NULL DEFAULT 0,
  approx INTEGER NOT NULL DEFAULT 0,
  label TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_ex_events_exam ON ex_events(exam_id, date_start);
CREATE TABLE IF NOT EXISTS ex_date_changes (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  event_kind TEXT NOT NULL,
  change TEXT NOT NULL CHECK (change IN ('changed','added','removed')),
  old_start TEXT, old_end TEXT, new_start TEXT, new_end TEXT,
  source TEXT,
  changed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ex_changes_time ON ex_date_changes(changed_at);
CREATE TABLE IF NOT EXISTS ex_stats (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  metric TEXT NOT NULL CHECK (metric IN ('places','candidates','admitted','competitions')),
  value REAL NOT NULL,
  value_max REAL,
  approx INTEGER NOT NULL DEFAULT 0,
  year INTEGER,
  note TEXT
);
CREATE TABLE IF NOT EXISTS ex_criteria (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ex_sources (
  id TEXT PRIMARY KEY,
  iso2 TEXT,
  label TEXT NOT NULL,
  domain TEXT
);
CREATE TABLE IF NOT EXISTS ex_exam_sources (
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES ex_sources(id) ON DELETE CASCADE,
  PRIMARY KEY (exam_id, source_id)
);
CREATE TABLE IF NOT EXISTS ex_paper_ext (
  paper_id TEXT PRIMARY KEY REFERENCES exam_papers(id) ON DELETE CASCADE,
  paper_key TEXT,
  base_code TEXT,
  questions INTEGER,
  scale_known INTEGER NOT NULL DEFAULT 0,
  rule_kind TEXT,
  rule_threshold REAL,
  rule_scale REAL,
  rule_weight REAL,
  rule_note TEXT,
  note TEXT,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ex_notes (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ex_schools (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT,
  iso2 TEXT,
  website TEXT
);
CREATE TABLE IF NOT EXISTS ex_exam_schools (
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  school_code TEXT NOT NULL REFERENCES ex_schools(code) ON DELETE CASCADE,
  recruits TEXT,
  PRIMARY KEY (exam_id, school_code)
);
CREATE TABLE IF NOT EXISTS ex_changelog (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  text TEXT NOT NULL,
  source TEXT
);
CREATE TABLE IF NOT EXISTS ex_program_sections (
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  paper_keys TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (exam_id, topic_id)
);
CREATE TABLE IF NOT EXISTS ex_methods (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  paper_key TEXT,
  title TEXT NOT NULL,
  points TEXT NOT NULL,
  source TEXT,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ex_docs (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  paper_key TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('subject','solution','jury_report')),
  title TEXT NOT NULL,
  source_name TEXT,
  pages TEXT,
  url TEXT NOT NULL DEFAULT '',
  size_bytes INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0
);
`;

export const MIGRATION_21_USER = `
CREATE TABLE IF NOT EXISTS b1_choices (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, exam_id)
);
CREATE TABLE IF NOT EXISTS b1_checklist (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  label TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, exam_id, item_key)
);
CREATE TABLE IF NOT EXISTS b1_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id TEXT REFERENCES exams(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('wrong_info','fake_contest','leak','scam','other')),
  field TEXT,
  message TEXT,
  link TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','sent','fixed','rejected')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS b1_seen (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  seen_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, exam_id)
);
CREATE TABLE IF NOT EXISTS b1_dayj (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  center TEXT,
  address TEXT,
  notes TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, exam_id)
);
`;

export const MIGRATION_22_INTEGRITY = `
CREATE TABLE IF NOT EXISTS b1_charter (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  accepted_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS b1_single_use (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_key TEXT NOT NULL,
  consumed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, content_key)
);
CREATE TABLE IF NOT EXISTS b1_integrity_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info','warning')),
  ref TEXT,
  detail TEXT,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_b1_integrity_user ON b1_integrity_events(user_id, created_at);
CREATE TABLE IF NOT EXISTS b1_alerts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('scam','leak','misinfo','advice')),
  title_i18n TEXT NOT NULL,
  body_i18n TEXT NOT NULL,
  exam_id TEXT REFERENCES exams(id) ON DELETE SET NULL,
  source_label TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  published_at INTEGER NOT NULL DEFAULT 0
);
`;
