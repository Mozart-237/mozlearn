// Sauvegarde cohérente à chaud : VACUUM INTO + contrôle d'intégrité + rotation.
// Usage : node scripts/backup.mjs [--db ./data/mozlearn.db] [--out ./backups] [--keep 14]
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function backup({ db, out, keep = 14, now = new Date() }) {
  if (!existsSync(db)) throw new Error(`Base introuvable : ${db}`);
  mkdirSync(out, { recursive: true });
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const target = resolve(join(out, `mozlearn-${stamp}.db`));
  const src = new DatabaseSync(db, { readOnly: true });
  try {
    src.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  } finally {
    src.close();
  }
  const copy = new DatabaseSync(target, { readOnly: true });
  const check = copy.prepare('PRAGMA integrity_check').get().integrity_check;
  copy.close();
  if (check !== 'ok') {
    rmSync(target);
    throw new Error(`Sauvegarde corrompue (${check}) : supprimée`);
  }
  const all = readdirSync(out).filter((f) => /^mozlearn-.*\.db$/.test(f)).sort();
  const removed = all.slice(0, Math.max(0, all.length - keep));
  for (const f of removed) rmSync(join(out, f));
  return { file: target, bytes: statSync(target).size, kept: all.length - removed.length, removed };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (name, def) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? process.argv[i + 1] : def;
  };
  try {
    const r = backup({ db: arg('db', process.env.DB_PATH || './data/mozlearn.db'), out: arg('out', process.env.BACKUP_DIR || './backups'), keep: Number(arg('keep', process.env.BACKUP_KEEP || 14)) });
    console.log(JSON.stringify({ level: 'info', msg: 'backup.done', ...r }));
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'backup.failed', error: e.message }));
    process.exit(1);
  }
}
