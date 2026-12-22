import type { DbModule } from './types';

// Lot h (faible connectivité, packs, données & énergie). Versions de migration réservées : 140 à 149.
export const module_h: DbModule = {
  id: 'h',
  migrations: [
    {
      // Catalogue de packs enrichi, état de téléchargement détaillé, cache de consultation, compteur de données.
      version: 140,
      sql: `
        ALTER TABLE content_packs ADD COLUMN title TEXT;
        ALTER TABLE content_packs ADD COLUMN exam_id TEXT;
        ALTER TABLE content_packs ADD COLUMN includes TEXT;
        ALTER TABLE content_packs ADD COLUMN priority INTEGER NOT NULL DEFAULT 100;
        ALTER TABLE content_packs ADD COLUMN stars INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE content_packs ADD COLUMN simulation INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE content_packs ADD COLUMN published_at TEXT;
        ALTER TABLE pack_downloads ADD COLUMN paused INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE pack_downloads ADD COLUMN disk_bytes INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE pack_downloads ADD COLUMN last_used_at INTEGER;
        ALTER TABLE pack_downloads ADD COLUMN error TEXT;
        CREATE TABLE IF NOT EXISTS h_pack_files (
          pack_id TEXT NOT NULL,
          path TEXT NOT NULL,
          size INTEGER NOT NULL,
          sha256 TEXT NOT NULL,
          PRIMARY KEY (pack_id, path)
        );
        CREATE TABLE IF NOT EXISTS h_cache (
          key TEXT PRIMARY KEY,
          size INTEGER NOT NULL,
          last_used_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS h_usage (
          week_start TEXT PRIMARY KEY,
          bytes_down INTEGER NOT NULL DEFAULT 0,
          bytes_up INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_h_cache_used ON h_cache(last_used_at);
      `,
    },
  ],
  seeds: [],
  // Données de l'appareil (pas du compte) : rien à exporter ni à effacer côté compte.
  userTables: [],
  conflicts: {},
};
