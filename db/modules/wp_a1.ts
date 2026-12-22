import type { DbModule } from './types';

// Lot a1 (Identité & accès). Versions de migration réservées : 10 à 19.
export const module_a1: DbModule = {
  id: 'a1',
  migrations: [
    {
      // Profil étendu, identités liées, consentement parental, parrainage, établissements
      version: 10,
      sql: `
        CREATE TABLE IF NOT EXISTS a1_profile_extra (
          user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          nickname TEXT,
          birth_year INTEGER,
          is_guest INTEGER NOT NULL DEFAULT 0,
          target_kind TEXT CHECK (target_kind IN ('score','rank')),
          target_value REAL,
          target_scale REAL,
          constraints TEXT,
          availability TEXT,
          updated_at INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS a1_identities (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          provider TEXT NOT NULL CHECK (provider IN ('email','google','facebook')),
          identifier TEXT NOT NULL,
          simulated INTEGER NOT NULL DEFAULT 0,
          verified_at INTEGER,
          created_at INTEGER NOT NULL DEFAULT 0,
          UNIQUE (user_id, provider)
        );
        CREATE TABLE IF NOT EXISTS a1_guardian_consents (
          user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          guardian_name TEXT,
          contact TEXT NOT NULL,
          contact_kind TEXT NOT NULL CHECK (contact_kind IN ('email','phone')),
          status TEXT NOT NULL CHECK (status IN ('pending','verified','declined')),
          request_id TEXT,
          simulated INTEGER NOT NULL DEFAULT 0,
          requested_at INTEGER NOT NULL DEFAULT 0,
          verified_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS a1_referral (
          user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          my_code TEXT NOT NULL UNIQUE,
          redeemed_code TEXT,
          redeemed_status TEXT CHECK (redeemed_status IN ('pending','confirmed','rejected')),
          redeemed_at INTEGER,
          created_at INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS a1_institutions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','teacher')),
          simulated INTEGER NOT NULL DEFAULT 0,
          joined_at INTEGER NOT NULL DEFAULT 0,
          UNIQUE (user_id, code)
        );
      `,
    },
    {
      // PIN, sessions, événements d'accès, packs de langues
      version: 11,
      sql: `
        CREATE TABLE IF NOT EXISTS a1_pin (
          user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          hash TEXT NOT NULL,
          salt TEXT NOT NULL,
          rounds INTEGER NOT NULL,
          failed_count INTEGER NOT NULL DEFAULT 0,
          locked_until INTEGER NOT NULL DEFAULT 0,
          biometric INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS a1_sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          device_id TEXT NOT NULL,
          label TEXT NOT NULL,
          platform TEXT NOT NULL DEFAULT '',
          remote INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL DEFAULT 0,
          last_seen_at INTEGER NOT NULL DEFAULT 0,
          revoked_at INTEGER,
          is_current INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_a1_sessions_user ON a1_sessions(user_id, revoked_at);
        CREATE TABLE IF NOT EXISTS a1_access_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          device_id TEXT,
          kind TEXT NOT NULL CHECK (kind IN ('session_start','pin_failed','pin_ok','remote_logout')),
          at INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_a1_events_user ON a1_access_events(user_id, at);
        CREATE TABLE IF NOT EXISTS a1_language_packs (
          code TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          native_name TEXT NOT NULL,
          rtl INTEGER NOT NULL DEFAULT 0,
          version INTEGER NOT NULL,
          base_lang TEXT NOT NULL DEFAULT 'fr',
          coverage REAL NOT NULL DEFAULT 0,
          reviewed INTEGER NOT NULL DEFAULT 0,
          strings TEXT NOT NULL,
          installed_at INTEGER NOT NULL DEFAULT 0
        );
      `,
    },
  ],
  seeds: [],
  // a1_pin est volontairement absente : l'empreinte du code n'est jamais exportée (elle part avec l'utilisateur
  // par suppression en cascade). Les packs de langues ne sont pas des données personnelles.
  userTables: [
    { table: 'a1_profile_extra', where: 'user_id = ?' },
    { table: 'a1_identities', where: 'user_id = ?' },
    { table: 'a1_guardian_consents', where: 'user_id = ?' },
    { table: 'a1_referral', where: 'user_id = ?' },
    { table: 'a1_institutions', where: 'user_id = ?' },
    { table: 'a1_sessions', where: 'user_id = ?' },
    { table: 'a1_access_events', where: 'user_id = ?' },
  ],
  conflicts: {
    a1_profile_extra: 'last_write_wins',
    a1_guardian_consents: 'server_wins',
    a1_referral: 'server_wins',
    a1_institutions: 'server_wins',
  },
};
