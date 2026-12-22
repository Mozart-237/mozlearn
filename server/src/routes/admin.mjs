// Administration : utilisateurs et rôles, tickets, base de connaissances, modération, abus, audit, statut du service.
import { ApiError, str, optStr, oneOf, obj, arr, bool, uid, parse, json, maskContact, id as vId } from '../util.mjs';
import { audit, page } from '../lib.mjs';
import { tx, verifyAudit } from '../db.mjs';
import { ROLES } from '../security.mjs';

export function register(app) {
  const { db, now } = app;

  // ---- Utilisateurs & rôles (coordonnées masquées sauf pour l'administrateur)
  app.route('GET', '/v1/admin/users', { perm: 'users.read' }, (ctx) => {
    const { limit, offset } = page(ctx.query);
    const q = `%${(ctx.query.q ?? '').toLowerCase()}%`;
    const rows = db.prepare("SELECT * FROM users WHERE ?='%%' OR LOWER(IFNULL(email,'')) LIKE ? OR LOWER(IFNULL(phone,'')) LIKE ? OR LOWER(IFNULL(display_name,'')) LIKE ? OR id=? ORDER BY created_at DESC LIMIT ? OFFSET ?").all(q, q, q, q, ctx.query.q ?? '', limit, offset);
    const full = ctx.user.roles.includes('admin');
    return {
      users: rows.map((u) => ({
        id: u.id, email: full ? u.email : u.email ? maskContact(u.email) : null, phone: full ? u.phone : u.phone ? maskContact(u.phone) : null, displayName: u.display_name, country: u.country, status: u.status,
        isMinor: !!u.is_minor, guardianVerified: !!u.guardian_verified, createdAt: u.created_at, lastSeenAt: u.last_seen_at, roles: db.prepare('SELECT role FROM user_roles WHERE user_id=?').all(u.id).map((r) => r.role),
      })),
    };
  });
  app.route('PUT', '/v1/admin/users/:id/roles', { perm: 'users.manage' }, (ctx) => {
    const roles = [...new Set(arr(ctx.body.roles, 'roles', { max: 10 }).map((r) => oneOf(r, 'roles', ROLES)))];
    if (!roles.includes('learner')) roles.push('learner');
    const u = db.prepare('SELECT id FROM users WHERE id=?').get(ctx.params.id);
    if (!u) throw new ApiError(404, 'not_found');
    if (u.id === ctx.user.id && !roles.includes('admin')) throw new ApiError(409, 'cannot_demote_self');
    tx(db, () => {
      db.prepare('DELETE FROM user_roles WHERE user_id=?').run(u.id);
      for (const r of roles) db.prepare('INSERT INTO user_roles(user_id,role,granted_at) VALUES(?,?,?)').run(u.id, r, now());
      audit(app, ctx.user, 'user.roles', u.id, { roles });
    });
    return { id: u.id, roles };
  });
  app.route('POST', '/v1/admin/users/:id/suspend', { perm: 'users.manage' }, (ctx) => {
    const suspended = bool(ctx.body.suspended, 'suspended');
    if (ctx.params.id === ctx.user.id) throw new ApiError(409, 'cannot_suspend_self');
    const r = db.prepare('UPDATE users SET status=? WHERE id=?').run(suspended ? 'suspended' : 'active', ctx.params.id);
    if (!r.changes) throw new ApiError(404, 'not_found');
    if (suspended) db.prepare('UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL').run(now(), ctx.params.id);
    audit(app, ctx.user, suspended ? 'user.suspend' : 'user.unsuspend', ctx.params.id);
    return { id: ctx.params.id, suspended };
  });
  app.route('POST', '/v1/admin/users/:id/logout', { perm: 'users.manage' }, (ctx) => {
    db.prepare('UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL').run(now(), ctx.params.id);
    audit(app, ctx.user, 'user.force_logout', ctx.params.id);
  });

  // ---- Tickets
  app.route('GET', '/v1/admin/tickets', { perm: 'support' }, (ctx) => ({
    tickets: (ctx.query.status ? db.prepare('SELECT id, ref, category, subject, status, assignee, created_at, updated_at FROM tickets WHERE status=? ORDER BY updated_at DESC LIMIT 200').all(ctx.query.status) : db.prepare('SELECT id, ref, category, subject, status, assignee, created_at, updated_at FROM tickets ORDER BY updated_at DESC LIMIT 200').all()),
  }));
  app.route('GET', '/v1/admin/tickets/:id', { perm: 'support' }, (ctx) => {
    const t = db.prepare('SELECT * FROM tickets WHERE id=?').get(ctx.params.id);
    if (!t) throw new ApiError(404, 'not_found');
    return { ...t, report: parse(t.report), messages: db.prepare('SELECT staff, body, created_at FROM ticket_messages WHERE ticket_id=? ORDER BY id').all(t.id) };
  });
  app.route('POST', '/v1/admin/tickets/:id/reply', { perm: 'support' }, (ctx) => {
    const t = db.prepare('SELECT id FROM tickets WHERE id=?').get(ctx.params.id);
    if (!t) throw new ApiError(404, 'not_found');
    db.prepare('INSERT INTO ticket_messages(ticket_id,author_id,staff,body,created_at) VALUES(?,?,1,?,?)').run(t.id, ctx.user.id, str(ctx.body.body, 'body', { max: 5000 }), now());
    db.prepare("UPDATE tickets SET status='pending', assignee=COALESCE(assignee,?), updated_at=? WHERE id=?").run(ctx.user.id, now(), t.id);
    return { ok: true };
  });
  app.route('PUT', '/v1/admin/tickets/:id', { perm: 'support' }, (ctx) => {
    const status = oneOf(ctx.body.status, 'status', ['open', 'pending', 'closed']);
    const r = db.prepare('UPDATE tickets SET status=?, assignee=?, updated_at=? WHERE id=?').run(status, optStr(ctx.body.assignee, 'assignee', { max: 80 }), now(), ctx.params.id);
    if (!r.changes) throw new ApiError(404, 'not_found');
    audit(app, ctx.user, 'ticket.update', ctx.params.id, { status });
    return { id: ctx.params.id, status };
  });
  app.route('PUT', '/v1/admin/status', { perm: 'support' }, (ctx) => {
    db.prepare('INSERT INTO service_status(id,state,message,updated_at) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state,message=excluded.message,updated_at=excluded.updated_at').run(oneOf(ctx.body.state, 'state', ['ok', 'degraded', 'outage']), optStr(ctx.body.message, 'message', { max: 300 }), now());
    audit(app, ctx.user, 'status.set', null, { state: ctx.body.state });
    return { ok: true };
  });

  // ---- Base de connaissances
  app.route('GET', '/v1/admin/kb', { perm: 'support' }, () => ({ articles: db.prepare('SELECT id, slug, lang, title, body, status, updated_at FROM kb_articles ORDER BY updated_at DESC').all() }));
  app.route('PUT', '/v1/admin/kb/:slug', { perm: 'support' }, (ctx) => {
    const b = obj(ctx.body);
    const slug = str(ctx.params.slug, 'slug', { max: 80, re: /^[a-z0-9][a-z0-9-]*$/ });
    db.prepare(`INSERT INTO kb_articles(id,slug,lang,title,body,status,updated_by,updated_at) VALUES(?,?,?,?,?,?,?,?)
      ON CONFLICT(slug) DO UPDATE SET lang=excluded.lang,title=excluded.title,body=excluded.body,status=excluded.status,updated_by=excluded.updated_by,updated_at=excluded.updated_at`).run(
      uid('kb_'), slug, oneOf(b.lang, 'lang', ['fr', 'en', 'ar', 'pt']), str(b.title, 'title', { max: 200 }), str(b.body, 'body', { max: 20000 }), oneOf(b.status ?? 'draft', 'status', ['draft', 'published']), ctx.user.id, now(),
    );
    audit(app, ctx.user, 'kb.upsert', slug);
    return { slug };
  });

  // ---- Modération humaine + escalade
  app.route('GET', '/v1/admin/moderation/queue', { perm: 'moderation' }, () => ({
    posts: db.prepare("SELECT id, kind, title, body, status, flags, created_at FROM posts WHERE status IN ('pending','hidden') ORDER BY created_at LIMIT 200").all().map((p) => ({ ...p, flags: parse(p.flags, []) })),
    reports: db.prepare("SELECT id, kind, target, reason, note, escalated, created_at FROM community_reports WHERE status='open' ORDER BY escalated DESC, created_at LIMIT 200").all(),
    aiReports: db.prepare("SELECT id, reason, note, created_at FROM ai_reports WHERE status='open' ORDER BY created_at LIMIT 100").all(),
    heldMessages: db.prepare("SELECT id, tutor_id, body, created_at FROM tutor_messages WHERE status='held' ORDER BY created_at LIMIT 100").all(),
  }));
  app.route('POST', '/v1/admin/moderation/posts/:id', { perm: 'moderation' }, (ctx) => {
    const decision = oneOf(ctx.body.decision, 'decision', ['approve', 'hide', 'reject']);
    const status = { approve: 'visible', hide: 'hidden', reject: 'rejected' }[decision];
    const r = db.prepare('UPDATE posts SET status=?, decided_by=? WHERE id=?').run(status, ctx.user.id, ctx.params.id);
    if (!r.changes) throw new ApiError(404, 'not_found');
    db.prepare("UPDATE community_reports SET status='handled' WHERE kind='post' AND target=? AND status='open'").run(ctx.params.id);
    audit(app, ctx.user, 'moderation.post', ctx.params.id, { decision });
    return { id: ctx.params.id, status };
  });
  app.route('POST', '/v1/admin/moderation/reports/:id', { perm: 'moderation' }, (ctx) => {
    const status = oneOf(ctx.body.status, 'status', ['open', 'handled', 'dismissed']);
    const r = db.prepare('UPDATE community_reports SET status=? WHERE id=?').run(status, ctx.params.id);
    if (!r.changes) throw new ApiError(404, 'not_found');
    audit(app, ctx.user, 'moderation.report', ctx.params.id, { status });
    return { id: ctx.params.id, status };
  });
  app.route('POST', '/v1/admin/moderation/ai-reports/:id', { perm: 'moderation' }, (ctx) => {
    db.prepare("UPDATE ai_reports SET status='handled' WHERE id=?").run(ctx.params.id);
    audit(app, ctx.user, 'moderation.ai_report', ctx.params.id);
  });

  // ---- Détection d'abus : agrégation des signaux réels (limitations de débit, OTP, webhooks, paiements)
  app.route('GET', '/v1/admin/abuse', { perm: 'abuse.read' }, (ctx) => {
    const hours = Math.min(Math.max(parseInt(ctx.query.hours ?? '24', 10) || 24, 1), 720);
    const since = now() - hours * 3600000;
    return {
      windowHours: hours,
      byKind: db.prepare('SELECT kind, COUNT(*) n FROM abuse_events WHERE ts>? GROUP BY kind ORDER BY n DESC').all(since),
      topSubjects: db.prepare('SELECT kind, subject, COUNT(*) n FROM abuse_events WHERE ts>? GROUP BY kind, subject HAVING n>=3 ORDER BY n DESC LIMIT 50').all(since),
      suspectedFraud: db.prepare("SELECT kind, subject, meta, ts FROM abuse_events WHERE ts>? AND kind IN ('payment_mismatch','payment_after_cancel','refresh_reuse','webhook_bad_signature') ORDER BY ts DESC LIMIT 50").all(since),
    };
  });

  // ---- Audit
  app.route('GET', '/v1/admin/audit', { perm: 'audit.read' }, (ctx) => {
    const { limit, offset } = page(ctx.query, 100, 500);
    return { entries: db.prepare('SELECT id, ts, actor_id, action, target, meta FROM audit_log ORDER BY id DESC LIMIT ? OFFSET ?').all(limit, offset) };
  });
  app.route('GET', '/v1/admin/audit/verify', { perm: 'audit.read' }, () => verifyAudit(db));
}
