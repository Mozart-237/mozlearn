// Accès base (node:sqlite) + migrations + audit chaîné.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { migrations } from './migrations.mjs';
import { sha256, json } from './util.mjs';

export function openDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  return db;
}

export function migrate(db, now = Date.now()) {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL)');
  const done = new Set(db.prepare('SELECT version FROM schema_migrations').all().map((r) => r.version));
  for (const m of migrations) {
    if (done.has(m.version)) continue;
    tx(db, () => {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations(version,name,applied_at) VALUES(?,?,?)').run(m.version, m.name, now);
    });
  }
  return db.prepare('SELECT MAX(version) v FROM schema_migrations').get().v;
}

// Transaction (imbriquable via points de sauvegarde)
let depth = 0;
export function tx(db, fn) {
  const name = `sp${depth}`;
  db.exec(depth === 0 ? 'BEGIN IMMEDIATE' : `SAVEPOINT ${name}`);
  depth++;
  try {
    const r = fn();
    depth--;
    db.exec(depth === 0 ? 'COMMIT' : `RELEASE ${name}`);
    return r;
  } catch (e) {
    depth--;
    db.exec(depth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${name}; RELEASE ${name}`);
    throw e;
  }
}

// Journal d'audit à chaîne de hachage : toute altération d'une ligne est détectable (voir /v1/admin/audit/verify).
export function audit(db, now, actorId, action, target = null, meta = null) {
  const prev = db.prepare('SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1').get()?.hash ?? '';
  const metaStr = meta ? json(meta) : null;
  const hash = sha256([prev, now, actorId ?? '', action, target ?? '', metaStr ?? ''].join('|'));
  db.prepare('INSERT INTO audit_log(ts,actor_id,action,target,meta,prev_hash,hash) VALUES(?,?,?,?,?,?,?)').run(
    now, actorId ?? null, action, target, metaStr, prev, hash,
  );
}

export function verifyAudit(db) {
  let prev = '';
  let count = 0;
  for (const r of db.prepare('SELECT * FROM audit_log ORDER BY id').iterate()) {
    const h = sha256([prev, r.ts, r.actor_id ?? '', r.action, r.target ?? '', r.meta ?? ''].join('|'));
    if (r.prev_hash !== prev || r.hash !== h) return { ok: false, brokenAt: r.id, count };
    prev = r.hash;
    count++;
  }
  return { ok: true, count };
}
