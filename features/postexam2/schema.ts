// Lot b2 : schémas SQL (migrations 30 à 34). Tout est saisi ou choisi par l'utilisateur : aucune donnée externe inventée.
const U = 'user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE';
const TS = 'created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0';

export const MIGRATION_30_ORIENTATION = `
CREATE TABLE IF NOT EXISTS b2_assess (
  ${U}, item_id TEXT NOT NULL, score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5), updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, item_id)
);
CREATE TABLE IF NOT EXISTS b2_careers (
  id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, tpl_key TEXT, title TEXT NOT NULL, field TEXT,
  country TEXT, description TEXT, outlook TEXT, salary_note TEXT, source TEXT, example INTEGER NOT NULL DEFAULT 0, ${TS}
);
CREATE TABLE IF NOT EXISTS b2_planb (
  id TEXT PRIMARY KEY, ${U}, exam_id TEXT, title TEXT NOT NULL, note TEXT, status TEXT NOT NULL DEFAULT 'idea', deadline TEXT, ${TS}
);
`;

export const MIGRATION_31_AFTER = `
CREATE TABLE IF NOT EXISTS b2_tasks (
  id TEXT PRIMARY KEY, ${U}, list_id TEXT NOT NULL, tpl_key TEXT, label TEXT, done INTEGER NOT NULL DEFAULT 0, due_date TEXT, note TEXT,
  position INTEGER NOT NULL DEFAULT 0, ${TS}
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_b2_tasks_tpl ON b2_tasks(user_id, list_id, tpl_key) WHERE tpl_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_b2_tasks_list ON b2_tasks(user_id, list_id);
CREATE TABLE IF NOT EXISTS b2_results (
  id TEXT PRIMARY KEY, ${U}, exam_id TEXT, exam_label TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting', published_on TEXT,
  appeal_deadline TEXT, rank_note TEXT, note TEXT, ${TS}
);
CREATE TABLE IF NOT EXISTS b2_money (
  id TEXT PRIMARY KEY, ${U}, scope TEXT NOT NULL, label TEXT NOT NULL, amount REAL NOT NULL, currency TEXT NOT NULL DEFAULT '',
  paid INTEGER NOT NULL DEFAULT 0, due_date TEXT, note TEXT, ${TS}
);
`;

export const MIGRATION_32_NETWORK = `
CREATE TABLE IF NOT EXISTS b2_feedback (
  id TEXT PRIMARY KEY, ${U}, exam_label TEXT NOT NULL, year INTEGER, topics TEXT, advice TEXT, ${TS}
);
CREATE TABLE IF NOT EXISTS b2_contacts (
  id TEXT PRIMARY KEY, ${U}, name TEXT NOT NULL, school TEXT, role TEXT, channel TEXT, status TEXT NOT NULL DEFAULT 'to_contact',
  next_contact TEXT, note TEXT, ${TS}
);
`;

export const MIGRATION_33_FUNDING = `
CREATE TABLE IF NOT EXISTS b2_schol (
  id TEXT PRIMARY KEY, ${U}, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'national', organisation TEXT, opens_on TEXT, deadline TEXT,
  amount_note TEXT, url TEXT, status TEXT NOT NULL DEFAULT 'watch', note TEXT, ${TS}
);
CREATE TABLE IF NOT EXISTS b2_docs (
  id TEXT PRIMARY KEY, ${U}, kind TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', max_words INTEGER, ${TS}
);
`;

export const MIGRATION_34_LOGISTICS = `
CREATE TABLE IF NOT EXISTS b2_trips (
  id TEXT PRIMARY KEY, ${U}, label TEXT NOT NULL, center TEXT, exam_date TEXT, exam_time TEXT, travel_min INTEGER, buffer_min INTEGER,
  mode TEXT, cost REAL, currency TEXT, note TEXT, ${TS}
);
CREATE TABLE IF NOT EXISTS b2_lodging (
  id TEXT PRIMARY KEY, ${U}, trip_id TEXT, name TEXT NOT NULL, kind TEXT, distance_note TEXT, price_note TEXT, contact TEXT,
  status TEXT NOT NULL DEFAULT 'idea', note TEXT, ${TS}
);
`;

/** Colonnes modifiables par table (liste blanche pour le dépôt générique). */
export const COLS: Record<string, string[]> = {
  b2_careers: ['title', 'field', 'country', 'description', 'outlook', 'salary_note', 'source'],
  b2_planb: ['exam_id', 'title', 'note', 'status', 'deadline'],
  b2_tasks: ['list_id', 'tpl_key', 'label', 'done', 'due_date', 'note', 'position'],
  b2_results: ['exam_id', 'exam_label', 'status', 'published_on', 'appeal_deadline', 'rank_note', 'note'],
  b2_money: ['scope', 'label', 'amount', 'currency', 'paid', 'due_date', 'note'],
  b2_feedback: ['exam_label', 'year', 'topics', 'advice'],
  b2_contacts: ['name', 'school', 'role', 'channel', 'status', 'next_contact', 'note'],
  b2_schol: ['name', 'kind', 'organisation', 'opens_on', 'deadline', 'amount_note', 'url', 'status', 'note'],
  b2_docs: ['kind', 'title', 'content', 'max_words'],
  b2_trips: ['label', 'center', 'exam_date', 'exam_time', 'travel_min', 'buffer_min', 'mode', 'cost', 'currency', 'note'],
  b2_lodging: ['trip_id', 'name', 'kind', 'distance_note', 'price_note', 'contact', 'status', 'note'],
};
export const USER_TABLES = ['b2_assess', 'b2_careers', 'b2_planb', 'b2_tasks', 'b2_results', 'b2_money', 'b2_feedback', 'b2_contacts', 'b2_schol', 'b2_docs', 'b2_trips', 'b2_lodging'];

/** Exemples de fiches métiers (libellés dans i18n, aucun salaire ni débouché chiffré). */
export const EXAMPLE_CAREERS = ['teacher', 'nurse', 'civil_engineer'] as const;
export const B2_SEED_VERSION = 1;
