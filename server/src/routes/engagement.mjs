// Notifications, support, base de connaissances, statut, analytique avec consentement, NPS.
import { ApiError, str, optStr, oneOf, obj, arr, int, num, bool, id as vId, uid, parse, json, DAY } from '../util.mjs';
import { audit, requireGuardianIfMinor, page } from '../lib.mjs';

const CATEGORIES = ['study', 'exam', 'payment', 'community', 'system', 'marketing'];
const EVENT_NAMES = ['screen_view', 'feature_used', 'session_start', 'export_done', 'goal_created', 'report_generated'];

export function register(app) {
  const { db, now, providers } = app;

  // ---- Notifications
  app.route('POST', '/v1/notifications/push-tokens', (ctx) => {
    db.prepare('INSERT OR REPLACE INTO push_tokens(user_id,token,platform,created_at) VALUES(?,?,?,?)').run(ctx.user.id, str(ctx.body.token, 'token', { max: 400 }), oneOf(ctx.body.platform, 'platform', ['android', 'ios', 'web']), now());
  });
  const defaultPrefs = { categories: Object.fromEntries(CATEGORIES.map((c) => [c, c !== 'marketing'])), quiet: { enabled: true, start: '21:00', end: '07:00', utcOffsetMin: 0 }, dailyCap: 5 };
  const prefsOf = (userId) => {
    const r = db.prepare('SELECT prefs FROM notif_prefs WHERE user_id=?').get(userId);
    return r ? { ...defaultPrefs, ...parse(r.prefs, {}) } : defaultPrefs;
  };
  app.route('GET', '/v1/notifications/prefs', (ctx) => prefsOf(ctx.user.id));
  app.route('PUT', '/v1/notifications/prefs', (ctx) => {
    const b = obj(ctx.body);
    const cats = obj(b.categories ?? defaultPrefs.categories, 'categories');
    for (const [k, v] of Object.entries(cats)) { oneOf(k, 'categories', CATEGORIES); bool(v, `categories.${k}`); }
    const hhmm = (v, f) => str(v, f, { re: /^([01]\d|2[0-3]):[0-5]\d$/ });
    const q = obj(b.quiet ?? defaultPrefs.quiet, 'quiet');
    const prefs = { categories: { ...defaultPrefs.categories, ...cats }, quiet: { enabled: bool(q.enabled, 'quiet.enabled'), start: hhmm(q.start, 'quiet.start'), end: hhmm(q.end, 'quiet.end'), utcOffsetMin: int(q.utcOffsetMin ?? 0, 'quiet.utcOffsetMin', { min: -720, max: 840 }) }, dailyCap: int(b.dailyCap ?? 5, 'dailyCap', { min: 0, max: 50 }) };
    db.prepare('INSERT INTO notif_prefs(user_id,prefs,updated_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET prefs=excluded.prefs, updated_at=excluded.updated_at').run(ctx.user.id, json(prefs), now());
    return prefs;
  });
  app.route('GET', '/v1/notifications', (ctx) => ({
    notifications: db.prepare("SELECT id, category, title, body, created_at FROM notifications WHERE user_id=? AND status IN ('sent','logged') ORDER BY created_at DESC LIMIT 50").all(ctx.user.id),
  }));
  const inQuiet = (prefs, t) => {
    if (!prefs.quiet.enabled) return false;
    const d = new Date(t + prefs.quiet.utcOffsetMin * 60000);
    const m = d.getUTCHours() * 60 + d.getUTCMinutes();
    const [sh, sm] = prefs.quiet.start.split(':').map(Number);
    const [eh, em] = prefs.quiet.end.split(':').map(Number);
    const s = sh * 60 + sm;
    const e = eh * 60 + em;
    return s <= e ? m >= s && m < e : m >= s || m < e;
  };
  // Envoi serveur : préférences, heures calmes et plafond quotidien TOUJOURS respectés (sauf catégorie « payment » pour les reçus)
  app.route('POST', '/v1/admin/notifications/send', { perm: 'notifications.send' }, async (ctx) => {
    const b = obj(ctx.body);
    const userId = vId(b.userId, 'userId');
    if (!db.prepare('SELECT 1 FROM users WHERE id=?').get(userId)) throw new ApiError(404, 'not_found');
    const category = oneOf(b.category, 'category', CATEGORIES);
    const n = { id: uid('n_'), userId, channel: oneOf(b.channel ?? 'push', 'channel', ['push', 'inapp']), category, title: str(b.title, 'title', { max: 120 }), body: str(b.body, 'body', { max: 500 }) };
    const prefs = prefsOf(userId);
    const t = now();
    let status;
    if (!prefs.categories[category]) status = 'suppressed_preference';
    else if (category !== 'payment' && inQuiet(prefs, t)) status = 'suppressed_quiet_hours';
    else if (db.prepare("SELECT COUNT(*) n FROM notifications WHERE user_id=? AND status IN ('sent','logged') AND created_at>?").get(userId, t - DAY).n >= prefs.dailyCap) status = 'suppressed_cap';
    else {
      const r = await providers.notify.send(n);
      status = r.delivered ? 'sent' : 'logged';
    }
    db.prepare('INSERT INTO notifications(id,user_id,channel,category,title,body,status,created_at) VALUES(?,?,?,?,?,?,?,?)').run(n.id, userId, n.channel, category, n.title, n.body, status, t);
    return { id: n.id, status };
  });

  // ---- Support
  const refOf = () => 'MZ-' + uid().replace(/-/g, '').slice(0, 8).toUpperCase();
  app.route('POST', '/v1/support/tickets', (ctx) => {
    const b = obj(ctx.body);
    const tid = vId(b.id);
    const dup = db.prepare('SELECT ref FROM tickets WHERE id=? AND user_id=?').get(tid, ctx.user.id);
    if (dup) return { ref: dup.ref };
    if (db.prepare('SELECT 1 FROM tickets WHERE id=?').get(tid)) throw new ApiError(409, 'id_taken');
    if (db.prepare('SELECT COUNT(*) n FROM tickets WHERE user_id=? AND created_at>?').get(ctx.user.id, now() - DAY).n >= 10) throw new ApiError(429, 'rate_limited', { retryAfterSec: 3600 });
    const ref = refOf();
    const report = b.report == null ? null : json(obj(b.report, 'report'));
    if (report && report.length > 20000) throw new ApiError(400, 'invalid', 'report');
    db.prepare('INSERT INTO tickets(id,ref,user_id,category,subject,body,report,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(tid, ref, ctx.user.id, str(b.category, 'category', { max: 40 }), str(b.subject, 'subject', { max: 200 }), str(b.body, 'body', { max: 5000 }), report, now(), now());
    return { ref };
  });
  app.route('GET', '/v1/support/tickets', (ctx) => ({ tickets: db.prepare('SELECT id, ref, category, subject, status, created_at, updated_at FROM tickets WHERE user_id=? ORDER BY created_at DESC LIMIT 50').all(ctx.user.id) }));
  app.route('GET', '/v1/support/tickets/:id', (ctx) => {
    const t = db.prepare('SELECT id, ref, category, subject, body, status, created_at FROM tickets WHERE id=? AND user_id=?').get(ctx.params.id, ctx.user.id);
    if (!t) throw new ApiError(404, 'not_found');
    return { ...t, messages: db.prepare('SELECT staff, body, created_at FROM ticket_messages WHERE ticket_id=? ORDER BY id').all(t.id) };
  });
  app.route('POST', '/v1/support/tickets/:id/messages', (ctx) => {
    const t = db.prepare('SELECT id FROM tickets WHERE id=? AND user_id=?').get(ctx.params.id, ctx.user.id);
    if (!t) throw new ApiError(404, 'not_found');
    db.prepare('INSERT INTO ticket_messages(ticket_id,author_id,staff,body,created_at) VALUES(?,?,0,?,?)').run(t.id, ctx.user.id, str(ctx.body.body, 'body', { max: 5000 }), now());
    db.prepare("UPDATE tickets SET status='open', updated_at=? WHERE id=? AND status<>'open'").run(now(), t.id);
  });
  app.route('GET', '/v1/status', { auth: false }, () => {
    const s = db.prepare('SELECT * FROM service_status WHERE id=1').get();
    return s ? { state: s.state, message: s.message ?? undefined, updatedAt: new Date(s.updated_at).toISOString() } : { state: 'unknown' }; // jamais « ok » inventé
  });
  app.route('GET', '/v1/kb', { auth: false }, (ctx) => {
    const q = (ctx.query.q ?? '').toLowerCase();
    const rows = db.prepare("SELECT slug, lang, title, body, updated_at FROM kb_articles WHERE status='published' AND (?='' OR lang=?) ORDER BY title").all(ctx.query.lang ?? '', ctx.query.lang ?? '');
    return { articles: rows.filter((a) => !q || a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q)) };
  });

  // ---- Consentement + analytique
  app.route('POST', '/v1/analytics/events', { auth: false }, (ctx) => {
    const b = obj(ctx.body);
    const consent = ctx.req.headers['x-consent'] === 'usage_analytics' || (ctx.user && db.prepare("SELECT granted FROM consents WHERE user_id=? AND purpose='usage_analytics'").get(ctx.user.id)?.granted === 1);
    if (!consent) throw new ApiError(403, 'consent_required'); // pas de consentement, pas de collecte
    if (ctx.user) requireGuardianIfMinor(ctx.user);
    const anonId = str(b.anonId, 'anonId', { re: /^anon_[A-Za-z0-9_-]{8,64}$/ });
    const lang = oneOf(b.lang ?? 'fr', 'lang', ['fr', 'en', 'ar', 'pt']);
    const events = arr(b.events, 'events', { max: 50 });
    const rows = events.map((e) => {
      const o = obj(e, 'event');
      const props = obj(o.props ?? {}, 'props');
      for (const [k, v] of Object.entries(props)) {
        if (!/^[a-z][a-z_]{0,31}$/.test(k)) throw new ApiError(400, 'invalid', 'props');
        if (!(typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^[a-z0-9_.-]{1,32}$/.test(v)))) throw new ApiError(400, 'invalid', 'props'); // pas de texte libre
      }
      return [oneOf(o.name, 'name', EVENT_NAMES), json(props), int(o.hour, 'hour', { min: 0 })];
    });
    for (const r of rows) db.prepare('INSERT INTO analytics_events(anon_id,lang,name,props,hour,received_at) VALUES(?,?,?,?,?,?)').run(anonId, lang, r[0], r[1], r[2], now());
    return { accepted: rows.length };
  });

  app.route('POST', '/v1/nps', (ctx) => {
    const last = db.prepare('SELECT created_at FROM nps_responses WHERE user_id=? ORDER BY created_at DESC LIMIT 1').get(ctx.user.id);
    if (last && now() - last.created_at < 30 * DAY) throw new ApiError(409, 'already_answered');
    const id = uid('nps_');
    db.prepare('INSERT INTO nps_responses(id,user_id,score,comment,created_at) VALUES(?,?,?,?,?)').run(id, ctx.user.id, int(ctx.body.score, 'score', { min: 0, max: 10 }), optStr(ctx.body.comment, 'comment', { max: 500 }), now());
    return { id };
  });
}
