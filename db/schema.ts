export const SCHEMA_VERSION = 1;

export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ============ 1. REFERENTIEL ============
CREATE TABLE IF NOT EXISTS countries (
  id TEXT PRIMARY KEY,
  iso2 TEXT NOT NULL UNIQUE,
  name_i18n TEXT NOT NULL,
  default_lang TEXT NOT NULL DEFAULT 'fr',
  currency TEXT,
  phone_code TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES subjects(id),
  code TEXT NOT NULL UNIQUE,
  name_i18n TEXT NOT NULL,
  icon TEXT,
  color TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  parent_id TEXT REFERENCES topics(id),
  position INTEGER NOT NULL DEFAULT 0,
  name_i18n TEXT NOT NULL,
  summary_i18n TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS exams (
  id TEXT PRIMARY KEY,
  country_id TEXT NOT NULL REFERENCES countries(id),
  code TEXT NOT NULL,
  name_i18n TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'autre' CHECK (category IN (
    'fonction_publique','ecole_nationale','sante','ingenieur',
    'securite_defense','enseignement','justice','finance','bourse','autre')),
  institution TEXT,
  description_i18n TEXT,
  eligibility_i18n TEXT,
  official_site TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (country_id, code)
);

CREATE TABLE IF NOT EXISTS exam_editions (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id),
  year INTEGER NOT NULL,
  registration_open TEXT,
  registration_close TEXT,
  exam_date TEXT,
  fee_amount REAL,
  fee_currency TEXT,
  places INTEGER,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN (
    'planned','open','closed','done','cancelled')),
  source_url TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (exam_id, year)
);

CREATE TABLE IF NOT EXISTS exam_papers (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id),
  subject_id TEXT REFERENCES subjects(id),
  name_i18n TEXT NOT NULL,
  coefficient REAL NOT NULL DEFAULT 1,
  duration_min INTEGER,
  format TEXT NOT NULL DEFAULT 'qcm' CHECK (format IN (
    'qcm','written','oral','practical','mixed')),
  max_score REAL NOT NULL DEFAULT 20,
  negative_marking REAL NOT NULL DEFAULT 0,
  eliminatory INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS exam_topics (
  exam_id TEXT NOT NULL REFERENCES exams(id),
  topic_id TEXT NOT NULL REFERENCES topics(id),
  weight REAL NOT NULL DEFAULT 1,
  PRIMARY KEY (exam_id, topic_id)
);

-- ============ 2. CONTENUS ============
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id),
  kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN (
    'text','video','audio','pdf','infographic')),
  title_i18n TEXT NOT NULL,
  body_i18n TEXT,
  media_url TEXT,
  duration_min INTEGER,
  difficulty INTEGER NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 5),
  position INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  published INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS flashcards (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id),
  front_i18n TEXT NOT NULL,
  back_i18n TEXT NOT NULL,
  difficulty INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS past_papers (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id),
  edition_year INTEGER NOT NULL,
  paper_id TEXT REFERENCES exam_papers(id),
  title_i18n TEXT NOT NULL,
  pdf_url TEXT,
  solution_url TEXT,
  duration_min INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS content_packs (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('exam','subject','topic')),
  scope_id TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'fr',
  version INTEGER NOT NULL DEFAULT 1,
  size_bytes INTEGER,
  checksum TEXT,
  url TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pack_downloads (
  pack_id TEXT PRIMARY KEY REFERENCES content_packs(id),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN (
    'queued','downloading','ready','failed','outdated')),
  progress REAL NOT NULL DEFAULT 0,
  version INTEGER,
  local_path TEXT,
  downloaded_at INTEGER
);

-- ============ 3. QUESTIONS & TESTS ============
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id),
  past_paper_id TEXT REFERENCES past_papers(id),
  kind TEXT NOT NULL DEFAULT 'single' CHECK (kind IN (
    'single','multiple','true_false','numeric','short_text','essay')),
  statement_i18n TEXT NOT NULL,
  explanation_i18n TEXT,
  difficulty INTEGER NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 5),
  points REAL NOT NULL DEFAULT 1,
  time_limit_sec INTEGER,
  year INTEGER,
  tags TEXT,
  answer_key TEXT,
  published INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS choices (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  label_i18n TEXT NOT NULL,
  is_correct INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tests (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN (
    'practice','chapter','daily','mock','diagnostic','custom')),
  exam_id TEXT REFERENCES exams(id),
  title_i18n TEXT NOT NULL,
  duration_min INTEGER,
  shuffle INTEGER NOT NULL DEFAULT 0,
  config TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS test_questions (
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id),
  position INTEGER NOT NULL DEFAULT 0,
  points REAL,
  PRIMARY KEY (test_id, question_id)
);

-- ============ 4. UTILISATEURS & PROGRESSION ============
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  remote_id TEXT,
  phone TEXT UNIQUE,
  email TEXT,
  display_name TEXT NOT NULL,
  country_id TEXT REFERENCES countries(id),
  lang TEXT NOT NULL DEFAULT 'fr',
  education_level TEXT,
  avatar TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id TEXT NOT NULL REFERENCES exams(id),
  target_date TEXT,
  daily_minutes INTEGER NOT NULL DEFAULT 60,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN (
    'active','paused','done')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS study_plans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  goal_id TEXT NOT NULL REFERENCES user_goals(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  generated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS study_plan_items (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES study_plans(id) ON DELETE CASCADE,
  planned_date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN (
    'lesson','quiz','flashcards','mock','review','rest')),
  ref_id TEXT,
  duration_min INTEGER,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN (
    'todo','done','skipped')),
  done_at INTEGER
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id),
  status TEXT NOT NULL DEFAULT 'started' CHECK (status IN (
    'started','completed')),
  percent REAL NOT NULL DEFAULT 0,
  last_position_sec INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_id TEXT REFERENCES tests(id),
  kind TEXT NOT NULL DEFAULT 'practice',
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  duration_sec INTEGER,
  score REAL,
  max_score REAL,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN (
    'in_progress','submitted','expired','abandoned')),
  integrity_flags TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS attempt_answers (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id),
  answer TEXT,
  is_correct INTEGER,
  score REAL,
  time_ms INTEGER,
  flagged INTEGER NOT NULL DEFAULT 0,
  answered_at INTEGER,
  UNIQUE (attempt_id, question_id)
);

CREATE TABLE IF NOT EXISTS essay_submissions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id),
  body TEXT,
  audio_path TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft','submitted','ai_graded','tutor_graded')),
  ai_feedback TEXT,
  tutor_feedback TEXT,
  score REAL,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS topic_stats (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id),
  attempts INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  avg_time_ms INTEGER,
  mastery REAL NOT NULL DEFAULT 0,
  last_seen_at INTEGER,
  next_review_at INTEGER,
  PRIMARY KEY (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS flashcard_reviews (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  flashcard_id TEXT NOT NULL REFERENCES flashcards(id),
  ease REAL NOT NULL DEFAULT 2.5,
  interval_days INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  due_at INTEGER NOT NULL DEFAULT 0,
  last_reviewed_at INTEGER,
  PRIMARY KEY (user_id, flashcard_id)
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity TEXT NOT NULL CHECK (entity IN ('lesson','question','flashcard')),
  entity_id TEXT NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_id, entity, entity_id)
);

-- ============ 5. MOTIVATION ============
CREATE TABLE IF NOT EXISTS xp_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  points INTEGER NOT NULL,
  ref TEXT,
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS badges (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_i18n TEXT NOT NULL,
  description_i18n TEXT,
  icon TEXT
);

CREATE TABLE IF NOT EXISTS user_badges (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id TEXT NOT NULL REFERENCES badges(id),
  earned_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS user_streaks (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  current INTEGER NOT NULL DEFAULT 0,
  best INTEGER NOT NULL DEFAULT 0,
  last_day TEXT
);

-- ============ 6. ASSISTANT IA, ACCES, NOTIFICATIONS ============
CREATE TABLE IF NOT EXISTS ai_conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  context_kind TEXT,
  context_id TEXT,
  title TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ai_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS entitlements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN (
    'active','expired','cancelled')),
  valid_until INTEGER,
  source TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  data TEXT,
  read_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'study',
  hour INTEGER NOT NULL,
  minute INTEGER NOT NULL DEFAULT 0,
  days_mask INTEGER NOT NULL DEFAULT 127,
  enabled INTEGER NOT NULL DEFAULT 1
);

-- ============ 7. SYNCHRONISATION & SYSTEME ============
CREATE TABLE IF NOT EXISTS sync_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('upsert','delete')),
  payload TEXT,
  created_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);

CREATE TABLE IF NOT EXISTS sync_state (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
);

-- ============ INDEX ============
CREATE INDEX IF NOT EXISTS idx_topics_subject ON topics(subject_id);
CREATE INDEX IF NOT EXISTS idx_exams_country ON exams(country_id);
CREATE INDEX IF NOT EXISTS idx_editions_exam ON exam_editions(exam_id, year);
CREATE INDEX IF NOT EXISTS idx_papers_exam ON exam_papers(exam_id);
CREATE INDEX IF NOT EXISTS idx_lessons_topic ON lessons(topic_id, position);
CREATE INDEX IF NOT EXISTS idx_flashcards_topic ON flashcards(topic_id);
CREATE INDEX IF NOT EXISTS idx_questions_topic ON questions(topic_id);
CREATE INDEX IF NOT EXISTS idx_choices_question ON choices(question_id, position);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON attempts(user_id, started_at);
CREATE INDEX IF NOT EXISTS idx_answers_attempt ON attempt_answers(attempt_id);
CREATE INDEX IF NOT EXISTS idx_plan_items ON study_plan_items(plan_id, planned_date);
CREATE INDEX IF NOT EXISTS idx_reviews_due ON flashcard_reviews(user_id, due_at);
CREATE INDEX IF NOT EXISTS idx_stats_review ON topic_stats(user_id, next_review_at);
CREATE INDEX IF NOT EXISTS idx_sync_created ON sync_queue(created_at);
`;
