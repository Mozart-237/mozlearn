// Fonctions partagées par les routes.
import { randomBytes } from 'node:crypto';
import { ApiError, sha256, hmac, uid, json } from './util.mjs';
import { signToken } from './security.mjs';
import { audit as auditRow } from './db.mjs';

export const rolesOf = (db, userId) => db.prepare('SELECT role FROM user_roles WHERE user_id=?').all(userId).map((r) => r.role);

export function createSession(app, userId, device = {}) {
  const { db, cfg, now } = app;
  const t = now();
  const id = uid('s_');
  const secret = randomBytes(32).toString('base64url');
  db.prepare(
    'INSERT INTO sessions(id,user_id,device_id,label,platform,created_at,last_seen_at,refresh_hash,refresh_expires_at) VALUES(?,?,?,?,?,?,?,?,?)',
  ).run(id, userId, device.deviceId ?? null, device.label ?? null, device.platform ?? null, t, t, sha256(secret), t + cfg.refreshTtlSec * 1000);
  // Nombre de sessions simultanées limité : la plus ancienne inactive est déconnectée
  const live = db.prepare('SELECT id FROM sessions WHERE user_id=? AND revoked_at IS NULL ORDER BY last_seen_at DESC, rowid DESC').all(userId);
  for (const old of live.slice(cfg.maxSessions)) db.prepare('UPDATE sessions SET revoked_at=? WHERE id=?').run(t, old.id);
  return { sessionId: id, ...issueAccess(app, userId, id), refreshToken: `${id}.${secret}` };
}

export function issueAccess({ cfg, now }, userId, sessionId) {
  const iat = Math.floor(now() / 1000);
  const exp = iat + cfg.accessTtlSec;
  return { token: signToken(cfg.tokenSecrets, { sub: userId, sid: sessionId, iat, exp }), expiresAt: exp * 1000 };
}

export const audit = (app, actor, action, target, meta) => auditRow(app.db, app.now(), actor?.id ?? actor ?? null, action, target, meta);

/** Écrit un enregistrement du flux de synchro (le curseur est le numéro de séquence). */
export function putSync(app, userId, entity, entityId, op, record) {
  app.db.prepare('INSERT OR REPLACE INTO sync_records(user_id,entity,entity_id,op,record,server_time) VALUES(?,?,?,?,?,?)').run(
    userId, entity, entityId, op, record == null ? null : json(record), app.now(),
  );
}

/** Mineur : le serveur exige l'âge connu, puis l'accord parental vérifié. Jamais décidé par le client. */
export function requireGuardianIfMinor(user) {
  if (user.birthYear == null) throw new ApiError(403, 'age_required');
  if (user.isMinor && !user.guardianVerified) throw new ApiError(403, 'guardian_consent_required');
}

export const hashTarget = (cfg, kind, to) => hmac(cfg.otpPepper, `${kind}:${to}`);

export function abuse(app, kind, subject, meta) {
  app.db.prepare('INSERT INTO abuse_events(ts,kind,subject,meta) VALUES(?,?,?,?)').run(app.now(), kind, subject, meta ? json(meta) : null);
}

export const page = (q, def = 50, max = 200) => {
  const limit = Math.min(Math.max(parseInt(q.limit ?? def, 10) || def, 1), max);
  const offset = Math.max(parseInt(q.offset ?? 0, 10) || 0, 0);
  return { limit, offset };
};
