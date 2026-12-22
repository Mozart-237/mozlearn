// Base SQLite réelle en mémoire, avec toutes les migrations et les données de départ.
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../../db/migrations.ts';
import { seedIfNeeded } from '../../db/seed.ts';

export function wrap(raw) {
  let depth = 0;
  return {
    raw,
    async execAsync(sql) { raw.exec(sql); },
    async runAsync(sql, params = []) {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getFirstAsync(sql, params = []) { return raw.prepare(sql).get(...params) ?? null; },
    async getAllAsync(sql, params = []) { return raw.prepare(sql).all(...params); },
    async withTransactionAsync(fn) {
      if (depth > 0) return fn();
      depth += 1;
      raw.exec('BEGIN');
      try { await fn(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; } finally { depth -= 1; }
    },
  };
}

export async function createTestDb({ seed = true } = {}) {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  for (const m of MIGRATIONS) raw.exec(m.sql);
  const db = wrap(raw);
  if (seed) await seedIfNeeded(db);
  return db;
}
