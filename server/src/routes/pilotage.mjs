// Santé, métriques Prometheus, feature flags, A/B testing, KPI calculés depuis les données réelles.
import { ApiError, Reply, str, optStr, oneOf, obj, arr, int, num, bool, uid, sha256, parse, json, safeEq, DAY, dayOf } from '../util.mjs';
import { audit } from '../lib.mjs';
import { tx } from '../db.mjs';

const bucket = (key, subject) => parseInt(sha256(`${key}:${subject}`).slice(0, 8), 16) % 100;

export function register(app) {
  const { db, cfg, now, metrics } = app;

  app.route('GET', '/health', { auth: false, limit: 'default' }, () => {
    try {
      db.prepare('SELECT 1').get();
    } catch {
      throw new ApiError(503, 'db_unavailable');
    }
    return { status: 'ok', version: cfg.version, schema: app.schemaVersion, uptimeSec: Math.floor((now() - app.startedAt) / 1000) };
  });

  const esc = (v) => String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
  app.route('GET', '/metrics', { auth: false, skipAuth: true, limit: 'default' }, (ctx) => {
    if (cfg.metricsToken && !safeEq(ctx.req.headers.authorization ?? '', `Bearer ${cfg.metricsToken}`)) throw new ApiError(401, 'unauthorized');
    const L = [];
    const g = (name, help, type = 'gauge') => L.push(`# HELP ${name} ${help}`, `# TYPE ${name} ${type}`);
    g('mozlearn_http_requests_total', 'Requêtes HTTP', 'counter');
    for (const [k, v] of metrics.counts) {
      const [m, r, s] = k.split('\u0000');
      L.push(`mozlearn_http_requests_total{method="${m}",route="${esc(r)}",status="${s}"} ${v}`);
    }
    g('mozlearn_http_request_duration_ms_sum', 'Durée cumulée (ms)', 'counter');
    g('mozlearn_http_request_duration_ms_count', 'Nombre de mesures', 'counter');
    for (const [k, d] of metrics.durations) {
      const [m, r] = k.split('\u0000');
      L.push(`mozlearn_http_request_duration_ms_sum{method="${m}",route="${esc(r)}"} ${d.sum}`, `mozlearn_http_request_duration_ms_count{method="${m}",route="${esc(r)}"} ${d.n}`);
    }
    const one = (sql, ...p) => db.prepare(sql).get(...p).n;
    g('mozlearn_uptime_seconds', 'Durée de fonctionnement');
    L.push(`mozlearn_uptime_seconds ${Math.floor((now() - app.startedAt) / 1000)}`);
    g('mozlearn_schema_version', 'Version du schéma');
    L.push(`mozlearn_schema_version ${app.schemaVersion}`);
    g('mozlearn_users_total', 'Comptes');
    L.push(`mozlearn_users_total ${one('SELECT COUNT(*) n FROM users')}`);
    g('mozlearn_sessions_active', 'Sessions actives');
    L.push(`mozlearn_sessions_active ${one('SELECT COUNT(*) n FROM sessions WHERE revoked_at IS NULL AND refresh_expires_at>?', now())}`);
    g('mozlearn_payments', 'Paiements par état');
    for (const r of db.prepare('SELECT state, COUNT(*) n FROM payments GROUP BY state').all()) L.push(`mozlearn_payments{state="${r.state}"} ${r.n}`);
    g('mozlearn_tickets_open', 'Tickets ouverts');
    L.push(`mozlearn_tickets_open ${one("SELECT COUNT(*) n FROM tickets WHERE status<>'closed'")}`);
    g('mozlearn_moderation_pending', 'Contenus en attente de modération');
    L.push(`mozlearn_moderation_pending ${one("SELECT COUNT(*) n FROM posts WHERE status IN ('pending','hidden')")}`);
    g('mozlearn_abuse_events_1h', 'Événements d\'abus sur 1 h');
    L.push(`mozlearn_abuse_events_1h ${one('SELECT COUNT(*) n FROM abuse_events WHERE ts>?', now() - 3600000)}`);
    return new Reply(200, L.join('\n') + '\n', { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8', 'Cache-Control': 'no-store' });
  });

  // ---- Feature flags (déploiement progressif déterministe : un même utilisateur reste toujours du même côté)
  const evalFlag = (f, subject, country) => {
    if (!f.enabled) return false;
    const c = parse(f.countries, []);
    if (c.length && !(country && c.includes(country))) return false;
    return bucket(f.key, subject) < f.rollout_percent;
  };
  app.route('GET', '/v1/flags', { auth: false }, (ctx) => {
    const subject = ctx.user?.id ?? str(ctx.query.anon ?? 'anonymous', 'anon', { max: 80 });
    const country = (ctx.user?.country ?? ctx.query.country ?? '').toUpperCase();
    return { flags: Object.fromEntries(db.prepare('SELECT * FROM flags').all().map((f) => [f.key, evalFlag(f, subject, country)])) };
  });
  const flagOut = (f) => ({ key: f.key, description: f.description, enabled: !!f.enabled, rolloutPercent: f.rollout_percent, countries: parse(f.countries, []), updatedAt: f.updated_at });
  app.route('GET', '/v1/admin/flags', { perm: 'flags.manage' }, () => ({ flags: db.prepare('SELECT * FROM flags ORDER BY key').all().map(flagOut) }));
  app.route('PUT', '/v1/admin/flags/:key', { perm: 'flags.manage' }, (ctx) => {
    const key = str(ctx.params.key, 'key', { max: 60, re: /^[a-z][a-z0-9_.-]*$/ });
    const b = obj(ctx.body);
    db.prepare(`INSERT INTO flags(key,description,enabled,rollout_percent,countries,updated_by,updated_at) VALUES(?,?,?,?,?,?,?)
      ON CONFLICT(key) DO UPDATE SET description=excluded.description,enabled=excluded.enabled,rollout_percent=excluded.rollout_percent,countries=excluded.countries,updated_by=excluded.updated_by,updated_at=excluded.updated_at`).run(
      key, optStr(b.description, 'description', { max: 200 }), bool(b.enabled, 'enabled') ? 1 : 0, int(b.rolloutPercent ?? 100, 'rolloutPercent', { min: 0, max: 100 }), json(arr(b.countries ?? [], 'countries', { max: 60 }).map((c) => str(c, 'countries', { re: /^[A-Z]{2}$/ }))), ctx.user.id, now(),
    );
    audit(app, ctx.user, 'flag.set', key, { enabled: b.enabled, rollout: b.rolloutPercent });
    return flagOut(db.prepare('SELECT * FROM flags WHERE key=?').get(key));
  });

  // ---- A/B testing
  const pick = (variants, key, subject) => {
    const total = variants.reduce((s, v) => s + v.weight, 0);
    let x = (parseInt(sha256(`exp:${key}:${subject}`).slice(0, 8), 16) % 10000) / 10000 * total;
    for (const v of variants) {
      if (x < v.weight) return v.name;
      x -= v.weight;
    }
    return variants[variants.length - 1].name;
  };
  const subjectOf = (ctx) => ctx.user?.id ?? `anon:${str(ctx.query.anon ?? ctx.body?.anon ?? '', 'anon', { max: 80 })}`;
  app.route('GET', '/v1/experiments/assign', { auth: false }, (ctx) => {
    const e = db.prepare("SELECT * FROM experiments WHERE key=? AND status='running'").get(ctx.query.key ?? '');
    if (!e) throw new ApiError(404, 'not_found');
    const subject = subjectOf(ctx);
    const variant = pick(parse(e.variants), e.key, subject);
    const hs = sha256(subject).slice(0, 16); // seule l'empreinte est stockée
    if (!db.prepare("SELECT 1 FROM experiment_events WHERE exp_key=? AND subject=? AND kind='exposure'").get(e.key, hs)) {
      db.prepare("INSERT INTO experiment_events(exp_key,variant,subject,kind,ts) VALUES(?,?,?,'exposure',?)").run(e.key, variant, hs, now());
    }
    return { key: e.key, variant };
  });
  app.route('POST', '/v1/experiments/convert', { auth: false }, (ctx) => {
    const e = db.prepare('SELECT * FROM experiments WHERE key=?').get(str(ctx.body.key, 'key', { max: 60 }));
    if (!e) throw new ApiError(404, 'not_found');
    const subject = subjectOf({ ...ctx, query: {} });
    const hs = sha256(subject).slice(0, 16);
    const exp = db.prepare("SELECT variant FROM experiment_events WHERE exp_key=? AND subject=? AND kind='exposure'").get(e.key, hs);
    if (!exp) throw new ApiError(409, 'not_exposed'); // pas de conversion sans exposition
    if (!db.prepare("SELECT 1 FROM experiment_events WHERE exp_key=? AND subject=? AND kind='conversion'").get(e.key, hs)) {
      db.prepare("INSERT INTO experiment_events(exp_key,variant,subject,kind,ts) VALUES(?,?,?,'conversion',?)").run(e.key, exp.variant, hs, now());
    }
    return { recorded: true };
  });
  const expOut = (e) => {
    const variants = parse(e.variants).map((v) => {
      const exposures = db.prepare("SELECT COUNT(*) n FROM experiment_events WHERE exp_key=? AND variant=? AND kind='exposure'").get(e.key, v.name).n;
      const conversions = db.prepare("SELECT COUNT(*) n FROM experiment_events WHERE exp_key=? AND variant=? AND kind='conversion'").get(e.key, v.name).n;
      return { ...v, exposures, conversions, rate: exposures ? conversions / exposures : null }; // aucun test statistique inventé : chiffres bruts
    });
    return { key: e.key, description: e.description, status: e.status, createdAt: e.created_at, variants };
  };
  app.route('GET', '/v1/admin/experiments', { perm: 'flags.manage' }, () => ({ experiments: db.prepare('SELECT * FROM experiments ORDER BY created_at DESC').all().map(expOut) }));
  app.route('POST', '/v1/admin/experiments', { perm: 'flags.manage' }, (ctx) => {
    const b = obj(ctx.body);
    const key = str(b.key, 'key', { max: 60, re: /^[a-z][a-z0-9_.-]*$/ });
    const variants = arr(b.variants, 'variants', { min: 2, max: 6 }).map((v, i) => ({ name: str(v?.name, `variants[${i}].name`, { max: 30, re: /^[a-z0-9_-]+$/ }), weight: num(v?.weight ?? 1, `variants[${i}].weight`, { min: 0.01, max: 1000 }) }));
    if (new Set(variants.map((v) => v.name)).size !== variants.length) throw new ApiError(400, 'invalid', 'variants');
    if (db.prepare('SELECT 1 FROM experiments WHERE key=?').get(key)) throw new ApiError(409, 'exists');
    db.prepare('INSERT INTO experiments(key,description,variants,created_at) VALUES(?,?,?,?)').run(key, optStr(b.description, 'description', { max: 300 }), json(variants), now());
    audit(app, ctx.user, 'experiment.create', key);
    return expOut(db.prepare('SELECT * FROM experiments WHERE key=?').get(key));
  });
  app.route('POST', '/v1/admin/experiments/:key/stop', { perm: 'flags.manage' }, (ctx) => {
    const r = db.prepare("UPDATE experiments SET status='stopped' WHERE key=?").run(ctx.params.key);
    if (!r.changes) throw new ApiError(404, 'not_found');
    audit(app, ctx.user, 'experiment.stop', ctx.params.key);
    return { key: ctx.params.key, status: 'stopped' };
  });

  // ---- KPI : tout vient de la base ; rapport nul quand le dénominateur est nul (« pas encore de données »), jamais un chiffre inventé
  app.route('GET', '/v1/admin/kpi', { perm: 'kpi.read' }, () => {
    const t = now();
    const today = dayOf(t);
    const users = db.prepare('SELECT id, created_at FROM users').all();
    const daysByUser = new Map();
    for (const r of db.prepare('SELECT user_id, day FROM user_days').all()) {
      if (!daysByUser.has(r.user_id)) daysByUser.set(r.user_id, new Set());
      daysByUser.get(r.user_id).add(r.day);
    }
    const addDays = (day, n) => dayOf(Date.parse(day + 'T00:00:00Z') + n * DAY);
    const retention = {};
    for (const n of [1, 7, 30]) {
      let eligible = 0;
      let retained = 0;
      for (const u of users) {
        const d0 = dayOf(u.created_at);
        const target = addDays(d0, n);
        if (target > today) continue; // la cohorte n'a pas encore atteint J+n
        eligible++;
        if (daysByUser.get(u.id)?.has(target)) retained++;
      }
      retention[`d${n}`] = { eligible, retained, rate: eligible ? retained / eligible : null };
    }
    const active = (days) => db.prepare('SELECT COUNT(DISTINCT user_id) n FROM user_days WHERE day>=?').get(addDays(today, -(days - 1))).n;
    const payers = db.prepare('SELECT COUNT(DISTINCT user_id) n FROM payments WHERE confirmed_at IS NOT NULL').get().n;
    const revenue = db.prepare("SELECT currency, SUM(CASE WHEN state='confirmed' THEN amount ELSE 0 END) net, COUNT(CASE WHEN state='confirmed' THEN 1 END) confirmed, COUNT(CASE WHEN state='refunded' THEN 1 END) refunded FROM payments WHERE confirmed_at IS NOT NULL GROUP BY currency").all();
    const nps = db.prepare('SELECT score FROM nps_responses WHERE created_at>?').all(t - 90 * DAY).map((r) => r.score);
    const prom = nps.filter((s) => s >= 9).length;
    const det = nps.filter((s) => s <= 6).length;
    const count = (sql, ...p) => db.prepare(sql).get(...p).n;
    return {
      generatedAt: t,
      users: { total: users.length, minors: count('SELECT COUNT(*) n FROM users WHERE is_minor=1'), minorsWithConsent: count('SELECT COUNT(*) n FROM users WHERE is_minor=1 AND guardian_verified=1') },
      activity: { dau: active(1), wau: active(7), mau: active(30) },
      retention,
      conversion: { registered: users.length, payers, rate: users.length ? payers / users.length : null },
      revenue,
      nps: { windowDays: 90, responses: nps.length, promoters: prom, detractors: det, score: nps.length ? Math.round(((prom - det) / nps.length) * 100) : null },
      content: Object.fromEntries(db.prepare('SELECT status, COUNT(*) n FROM cms_items GROUP BY status').all().map((r) => [r.status, r.n])),
      support: { openTickets: count("SELECT COUNT(*) n FROM tickets WHERE status<>'closed'") },
      moderation: { pending: count("SELECT COUNT(*) n FROM posts WHERE status IN ('pending','hidden')"), openReports: count("SELECT COUNT(*) n FROM community_reports WHERE status='open'") },
      ai: { callsToday: count("SELECT COUNT(*) n FROM ai_log WHERE day=? AND cached=0 AND status='ok'", today), cacheHitsToday: count('SELECT COUNT(*) n FROM ai_log WHERE day=? AND cached=1', today), unavailableToday: count("SELECT COUNT(*) n FROM ai_log WHERE day=? AND status='unavailable'", today) },
    };
  });
}
