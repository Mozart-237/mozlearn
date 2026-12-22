// Identité et accès (docs/api/a1.md) : OTP e-mail/téléphone, jetons, sessions, consentement parental, profil, RGPD.
import { randomInt } from 'node:crypto';
import { ApiError, sha256, hmac, uid, safeEq, email as vEmail, phone as vPhone, str, optStr, int, oneOf, obj, bool, id as vId, json } from '../util.mjs';
import { createSession, issueAccess, rolesOf, audit, hashTarget, abuse } from '../lib.mjs';
import { tx } from '../db.mjs';
import { permissionsOf } from '../security.mjs';

export function register(app) {
  const { db, cfg, now, providers } = app;
  const AUTH = { auth: false, limit: 'auth' };

  async function requestOtp(ctx, kind, to, purpose, meta = null) {
    const t = now();
    const th = hashTarget(cfg, kind, to);
    const last = db.prepare('SELECT created_at FROM otps WHERE target_hash=? ORDER BY created_at DESC LIMIT 1').get(th);
    if (last && t - last.created_at < cfg.otpCooldownSec * 1000) {
      throw new ApiError(429, 'rate_limited', { retryAfterSec: Math.ceil((cfg.otpCooldownSec * 1000 - (t - last.created_at)) / 1000) });
    }
    const n = db.prepare('SELECT COUNT(*) n FROM otps WHERE target_hash=? AND created_at>?').get(th, t - 3600000).n;
    if (n >= cfg.otpPerTargetPerHour) {
      abuse(app, 'otp_flood', th.slice(0, 16));
      throw new ApiError(429, 'rate_limited', { retryAfterSec: 3600 });
    }
    const code = String(randomInt(0, 1000000)).padStart(6, '0');
    const otpId = uid('o_');
    db.prepare('INSERT INTO otps(id,target_hash,kind,purpose,code_hash,expires_at,created_at,meta) VALUES(?,?,?,?,?,?,?,?)').run(
      otpId, th, kind, purpose, hmac(cfg.otpPepper, otpId + code), t + cfg.otpTtlSec * 1000, t, meta ? json(meta) : null,
    );
    await providers.otp.send({ kind, to, code, purpose, lang: ctx.body?.lang ?? 'fr' });
    return { retryAfterSec: cfg.otpCooldownSec };
  }

  // true = code correct ; lève 429 si trop d'essais ; false sinon
  function checkOtp(th, purpose, code) {
    const t = now();
    const o = db.prepare('SELECT * FROM otps WHERE target_hash=? AND purpose=? AND used_at IS NULL AND expires_at>? ORDER BY created_at DESC LIMIT 1').get(th, purpose, t);
    if (!o) return false;
    if (o.attempts >= cfg.otpMaxAttempts) throw new ApiError(429, 'rate_limited', { retryAfterSec: Math.ceil((o.expires_at - t) / 1000) });
    db.prepare('UPDATE otps SET attempts=attempts+1 WHERE id=?').run(o.id);
    if (!safeEq(hmac(cfg.otpPepper, o.id + code), o.code_hash)) {
      abuse(app, 'otp_failed', th.slice(0, 16));
      return false;
    }
    db.prepare('UPDATE otps SET used_at=? WHERE id=?').run(t, o.id);
    return true;
  }

  function device(body) {
    return { deviceId: optStr(body.deviceId, 'deviceId', { max: 80 }), label: optStr(body.label, 'label', { max: 80 }), platform: optStr(body.platform, 'platform', { max: 20 }) };
  }

  function loginUser(kind, to, body) {
    return tx(db, () => {
      const col = kind === 'email' ? 'email' : 'phone';
      let u = db.prepare(`SELECT * FROM users WHERE ${col}=?`).get(to);
      const isNew = !u;
      const t = now();
      if (!u) {
        const idu = uid('u_');
        db.prepare(`INSERT INTO users(id,${col},created_at) VALUES(?,?,?)`).run(idu, to, t);
        db.prepare('INSERT INTO user_roles(user_id,role,granted_at) VALUES(?,?,?)').run(idu, 'learner', t);
        u = db.prepare('SELECT * FROM users WHERE id=?').get(idu);
        audit(app, idu, 'user.created');
      }
      if (u.status !== 'active') throw new ApiError(403, 'account_suspended');
      // Un parent qui se connecte est rattaché aux demandes d'accord faites avec son contact
      db.prepare('UPDATE guardian_links SET guardian_user_id=? WHERE contact_hash=? AND guardian_user_id IS NULL').run(u.id, hashTarget(cfg, kind, to));
      if (kind === 'email' && cfg.adminEmails.includes(to) && !rolesOf(db, u.id).includes('admin')) {
        db.prepare('INSERT INTO user_roles(user_id,role,granted_at) VALUES(?,?,?)').run(u.id, 'admin', t);
        audit(app, u.id, 'role.bootstrap_admin', u.id);
      }
      const s = createSession(app, u.id, device(body));
      return { remoteId: u.id, token: s.token, refreshToken: s.refreshToken, expiresAt: s.expiresAt, sessionId: s.sessionId, isNewAccount: isNew, [col]: to, displayName: u.display_name ?? undefined };
    });
  }

  for (const kind of ['email', 'phone']) {
    app.route('POST', `/v1/identity/${kind}/request`, AUTH, (ctx) => {
      const to = kind === 'email' ? vEmail(ctx.body.email) : vPhone(ctx.body.phone);
      return requestOtp(ctx, kind, to, 'login');
    });
    app.route('POST', `/v1/identity/${kind}/verify`, AUTH, (ctx) => {
      const to = kind === 'email' ? vEmail(ctx.body.email) : vPhone(ctx.body.phone);
      const code = str(ctx.body.code, 'code', { min: 6, max: 6, re: /^\d{6}$/ });
      if (!checkOtp(hashTarget(cfg, kind, to), 'login', code)) throw new ApiError(400, 'invalid');
      return loginUser(kind, to, ctx.body);
    });
  }
  // Connexion sociale : aucun fournisseur d'identité branché dans l'implémentation de référence
  app.route('POST', '/v1/identity/social', AUTH, () => {
    throw new ApiError(503, 'unavailable', { reason: 'no_identity_provider' });
  });

  app.route('POST', '/v1/identity/token/refresh', AUTH, (ctx) => {
    const raw = str(ctx.body.refreshToken, 'refreshToken', { max: 200 });
    const [sid, secret] = raw.split('.');
    const s = sid && secret ? db.prepare('SELECT * FROM sessions WHERE id=?').get(sid) : null;
    if (!s || s.revoked_at || s.refresh_expires_at <= now()) throw new ApiError(401, 'unauthorized');
    const h = sha256(secret);
    if (s.prev_refresh_hash && safeEq(h, s.prev_refresh_hash)) {
      // Jeton de rotation rejoué = vol probable : la session entière est révoquée
      db.prepare('UPDATE sessions SET revoked_at=? WHERE id=?').run(now(), s.id);
      abuse(app, 'refresh_reuse', s.user_id);
      audit(app, s.user_id, 'session.refresh_reuse', s.id);
      throw new ApiError(401, 'unauthorized');
    }
    if (!safeEq(h, s.refresh_hash)) throw new ApiError(401, 'unauthorized');
    const user = db.prepare('SELECT status FROM users WHERE id=?').get(s.user_id);
    if (user?.status !== 'active') throw new ApiError(401, 'unauthorized');
    const fresh = Buffer.from(sha256(uid()), 'hex').toString('base64url');
    db.prepare('UPDATE sessions SET prev_refresh_hash=?, refresh_hash=?, refresh_expires_at=?, last_seen_at=? WHERE id=?').run(
      s.refresh_hash, sha256(fresh), now() + cfg.refreshTtlSec * 1000, now(), s.id,
    );
    return { ...issueAccess(app, s.user_id, s.id), refreshToken: `${s.id}.${fresh}` };
  });

  app.route('POST', '/v1/identity/logout', (ctx) => {
    db.prepare('UPDATE sessions SET revoked_at=? WHERE id=? AND revoked_at IS NULL').run(now(), ctx.sessionId);
  });

  // ---- Sessions
  const sessionRow = (s, current) => ({ id: s.id, deviceId: s.device_id, label: s.label, platform: s.platform, createdAt: s.created_at, lastSeenAt: s.last_seen_at, current: s.id === current });
  app.route('POST', '/v1/identity/sessions', (ctx) => {
    const d = device(ctx.body);
    db.prepare('UPDATE sessions SET device_id=COALESCE(?,device_id), label=COALESCE(?,label), platform=COALESCE(?,platform) WHERE id=?').run(d.deviceId, d.label, d.platform, ctx.sessionId);
    return { sessionId: ctx.sessionId, limit: cfg.maxSessions };
  });
  app.route('GET', '/v1/identity/sessions', (ctx) => ({
    sessions: db.prepare('SELECT * FROM sessions WHERE user_id=? AND revoked_at IS NULL AND refresh_expires_at>? ORDER BY last_seen_at DESC').all(ctx.user.id, now()).map((s) => sessionRow(s, ctx.sessionId)),
    limit: cfg.maxSessions,
  }));
  app.route('DELETE', '/v1/identity/sessions/:id', (ctx) => {
    const r = db.prepare('UPDATE sessions SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL').run(now(), ctx.params.id, ctx.user.id);
    if (!r.changes) throw new ApiError(404, 'not_found');
    audit(app, ctx.user, 'session.revoked', ctx.params.id);
  });
  app.route('POST', '/v1/identity/sessions/revoke-others', (ctx) => {
    const keep = str(ctx.body.keepSessionId ?? ctx.sessionId, 'keepSessionId', { max: 80 });
    db.prepare('UPDATE sessions SET revoked_at=? WHERE user_id=? AND id<>? AND revoked_at IS NULL').run(now(), ctx.user.id, keep);
    audit(app, ctx.user, 'session.revoke_others');
  });

  // ---- Profil, consentements, RGPD
  const me = (u) => ({ id: u.id, email: u.email, phone: u.phone, displayName: u.displayName, birthYear: u.birthYear, country: u.country, isMinor: u.isMinor, guardianVerified: u.guardianVerified, roles: u.roles, permissions: u.permissions });
  app.route('GET', '/v1/me', (ctx) => me(ctx.user));
  app.route('PUT', '/v1/me', (ctx) => {
    const b = obj(ctx.body);
    const u = ctx.user;
    if (b.displayName !== undefined) db.prepare('UPDATE users SET display_name=? WHERE id=?').run(optStr(b.displayName, 'displayName', { max: 60 }), u.id);
    if (b.country !== undefined) db.prepare('UPDATE users SET country=? WHERE id=?').run(optStr(b.country, 'country', { max: 2, re: /^[A-Z]{2}$/ }), u.id);
    if (b.birthYear !== undefined) {
      const y = int(b.birthYear, 'birthYear', { min: 1930, max: new Date(now()).getUTCFullYear() });
      if (u.birthYear != null && u.birthYear !== y) throw new ApiError(403, 'birth_year_locked'); // changement via le support uniquement
      const minAge = new Date(now()).getUTCFullYear() - y - 1; // âge minimal possible : cas le plus protecteur
      db.prepare('UPDATE users SET birth_year=?, is_minor=? WHERE id=?').run(y, minAge < cfg.minorAge ? 1 : 0, u.id);
    }
    const fresh = db.prepare('SELECT * FROM users WHERE id=?').get(u.id);
    return { id: fresh.id, displayName: fresh.display_name, birthYear: fresh.birth_year, country: fresh.country, isMinor: !!fresh.is_minor, guardianVerified: !!fresh.guardian_verified };
  });

  const PURPOSES = ['usage_analytics', 'personalized_ads', 'marketing', 'research'];
  app.route('GET', '/v1/consents', (ctx) => ({
    consents: db.prepare('SELECT purpose, granted, ts FROM consents WHERE user_id=?').all(ctx.user.id).map((c) => ({ purpose: c.purpose, granted: !!c.granted, ts: c.ts })),
  }));
  app.route('PUT', '/v1/consents/:purpose', (ctx) => {
    const purpose = oneOf(ctx.params.purpose, 'purpose', PURPOSES);
    const granted = bool(ctx.body.granted, 'granted');
    // Un mineur sans accord parental ne peut consentir à aucune finalité facultative
    if (granted && ctx.user.isMinor && !ctx.user.guardianVerified) throw new ApiError(403, 'guardian_consent_required');
    db.prepare('INSERT INTO consents(user_id,purpose,granted,ts) VALUES(?,?,?,?) ON CONFLICT(user_id,purpose) DO UPDATE SET granted=excluded.granted, ts=excluded.ts').run(ctx.user.id, purpose, granted ? 1 : 0, now());
    return { purpose, granted };
  });

  app.route('GET', '/v1/me/export', (ctx) => {
    const uidv = ctx.user.id;
    const all = (sql, ...p) => db.prepare(sql).all(...p);
    return {
      exportedAt: now(),
      profile: me(ctx.user),
      sessions: all('SELECT id, label, platform, created_at, last_seen_at FROM sessions WHERE user_id=?', uidv),
      consents: all('SELECT purpose, granted, ts FROM consents WHERE user_id=?', uidv),
      records: all('SELECT entity, entity_id, op, record, server_time FROM sync_records WHERE user_id=?', uidv),
      payments: all('SELECT id, plan_id, state, amount, currency, created_at FROM payments WHERE user_id=?', uidv),
      tickets: all('SELECT ref, category, subject, status, created_at FROM tickets WHERE user_id=?', uidv),
      posts: all('SELECT id, kind, title, body, status, created_at FROM posts WHERE user_id=?', uidv),
    };
  });
  // Effacement : données de compte supprimées ; les écritures comptables (paiements) sont conservées sans identité directe (obligation légale)
  app.route('DELETE', '/v1/me', (ctx) => {
    const u = ctx.user.id;
    tx(db, () => {
      for (const [table, col] of [['sync_records', 'user_id'], ['sync_ops', 'user_id'], ['push_tokens', 'user_id'], ['notif_prefs', 'user_id'], ['notifications', 'user_id'],
        ['consents', 'user_id'], ['user_days', 'user_id'], ['nps_responses', 'user_id'], ['ai_log', 'user_id'], ['class_members', 'user_id'], ['assignment_progress', 'user_id'],
        ['posts', 'user_id'], ['guardian_links', 'child_id'], ['tutor_messages', 'user_id'], ['mentorships', 'user_id']]) db.prepare(`DELETE FROM ${table} WHERE ${col}=?`).run(u);
      db.prepare("UPDATE payments SET phone_last2=NULL WHERE user_id=?").run(u);
      db.prepare('DELETE FROM users WHERE id=?').run(u);
      audit(app, null, 'user.deleted', sha256(u).slice(0, 12));
    });
  });

  // ---- Consentement parental (mineurs)
  app.route('POST', '/v1/identity/guardian/request', { limit: 'auth' }, async (ctx) => {
    const b = obj(ctx.body);
    const kind = oneOf(b.kind, 'kind', ['email', 'phone']);
    const contact = kind === 'email' ? vEmail(b.contact) : vPhone(b.contact);
    const guardianName = str(b.guardianName, 'guardianName', { max: 80 });
    const th = hashTarget(cfg, kind, contact);
    const own = kind === 'email' ? ctx.user.email : ctx.user.phone;
    if (own && hashTarget(cfg, kind, own) === th) throw new ApiError(400, 'invalid', 'contact'); // on ne se donne pas son propre accord
    const linkId = uid('g_');
    const guardian = db.prepare(`SELECT id FROM users WHERE ${kind === 'email' ? 'email' : 'phone'}=?`).get(contact);
    db.prepare('INSERT INTO guardian_links(id,child_id,contact_hash,kind,guardian_name,guardian_user_id,status,created_at) VALUES(?,?,?,?,?,?,?,?)').run(
      linkId, ctx.user.id, th, kind, guardianName, guardian?.id ?? null, 'pending', now(),
    );
    const r = await requestOtp(ctx, kind, contact, `guardian:${linkId}`);
    return { requestId: linkId, ...r };
  });
  app.route('POST', '/v1/identity/guardian/verify', { limit: 'auth' }, (ctx) => {
    const requestId = vId(ctx.body.requestId, 'requestId');
    const code = str(ctx.body.code, 'code', { min: 6, max: 6, re: /^\d{6}$/ });
    const link = db.prepare('SELECT * FROM guardian_links WHERE id=? AND child_id=?').get(requestId, ctx.user.id);
    if (!link) throw new ApiError(404, 'not_found');
    if (link.status === 'verified') return { verified: true };
    if (!checkOtp(link.contact_hash, `guardian:${link.id}`, code)) return { verified: false };
    tx(db, () => {
      db.prepare("UPDATE guardian_links SET status='verified', verified_at=? WHERE id=?").run(now(), link.id);
      db.prepare('UPDATE users SET guardian_verified=1 WHERE id=?').run(ctx.user.id);
      audit(app, ctx.user, 'guardian.verified', link.id);
    });
    return { verified: true };
  });
  // Espace parent : le parent voit uniquement ses enfants liés (identité minimale) et peut retirer son accord
  app.route('GET', '/v1/parents/children', (ctx) => ({
    children: db.prepare("SELECT g.id link, u.id child_id, u.display_name, g.verified_at FROM guardian_links g JOIN users u ON u.id=g.child_id WHERE g.guardian_user_id=? AND g.status='verified'").all(ctx.user.id)
      .map((r) => ({ linkId: r.link, childId: r.child_id, displayName: r.display_name, since: r.verified_at })),
  }));
  app.route('POST', '/v1/parents/children/:linkId/revoke', (ctx) => {
    const l = db.prepare("SELECT * FROM guardian_links WHERE id=? AND guardian_user_id=? AND status='verified'").get(ctx.params.linkId, ctx.user.id);
    if (!l) throw new ApiError(404, 'not_found');
    tx(db, () => {
      db.prepare("UPDATE guardian_links SET status='revoked' WHERE id=?").run(l.id);
      const still = db.prepare("SELECT COUNT(*) n FROM guardian_links WHERE child_id=? AND status='verified'").get(l.child_id).n;
      if (!still) {
        db.prepare('UPDATE users SET guardian_verified=0 WHERE id=?').run(l.child_id);
        db.prepare("UPDATE consents SET granted=0, ts=? WHERE user_id=?").run(now(), l.child_id);
      }
      audit(app, ctx.user, 'guardian.revoked', l.id);
    });
  });
}
