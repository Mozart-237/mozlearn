// Lot g2 : tutorat, classes virtuelles, mentorat. Migrations 120 et 121 (additives).
// g2_tutors = cache de l'annuaire reçu du serveur ; `verification` n'est jamais écrit à partir d'une saisie locale.
export const MIGRATION_120_G2 = `
CREATE TABLE IF NOT EXISTS g2_tutors (
  id TEXT PRIMARY KEY,
  pseudonym TEXT NOT NULL,
  subjects TEXT NOT NULL DEFAULT '[]',
  bio TEXT,
  rate_amount REAL,
  rate_currency TEXT,
  verification TEXT NOT NULL DEFAULT 'unverified' CHECK (verification IN ('unverified','verified')),
  rating_avg REAL,
  rating_count INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g2_bookings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tutor_id TEXT NOT NULL,
  tutor_pseudonym TEXT NOT NULL,
  subject TEXT NOT NULL,
  start_at INTEGER NOT NULL,
  duration_min INTEGER NOT NULL,
  trial INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','cancelled','completed')),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_g2_bookings_user ON g2_bookings(user_id, start_at);
`;
export const MIGRATION_121_G2 = `
CREATE TABLE IF NOT EXISTS g2_reviews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tutor_id TEXT NOT NULL,
  booking_id TEXT NOT NULL UNIQUE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent')),
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g2_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tutor_id TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('out','in')),
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent')),
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_g2_messages ON g2_messages(user_id, tutor_id, created_at);
CREATE TABLE IF NOT EXISTS g2_class_prefs (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'audio_only' CHECK (mode IN ('audio_only','text_only','video_low')),
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS g2_mentorship (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('mentee','mentor')),
  exam_label TEXT NOT NULL,
  subject TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','matched','cancelled')),
  matched_pseudonym TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
`;
