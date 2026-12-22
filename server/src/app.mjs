// Noyau HTTP : routeur, authentification, en-têtes de sécurité, limitation de débit, métriques, fichiers statiques.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';
import { createLogger } from './log.mjs';
import { openDb, migrate } from './db.mjs';
import { ApiError, Reply, uid, sha256, obj } from './util.mjs';
import { createLimiter, verifyToken, can, permissionsOf } from './security.mjs';
import { ConsoleOtpSender, RefusalAiProvider, SandboxPaymentProvider, JournalNotificationSender } from './providers.mjs';
import { rolesOf } from './lib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

function compile(pattern) {
  const keys = [];
  const re = pattern.replace(/\/(:|\*)([A-Za-z_]+)/g, (_, kind, name) => {
    keys.push(name);
    return kind === '*' ? '/(.+)' : '/([^/]+)';
  });
  return { re: new RegExp(`^${re}$`), keys };
}

export async function createApp(overrides = {}) {
  const cfg = overrides.cfg ?? loadConfig(process.env, overrides.config ?? {});
  const now = overrides.now ?? Date.now;
  const logLines = [];
  const log = overrides.log ?? createLogger({ level: cfg.logLevel, now, sink: overrides.logSink ?? ((l) => process.stdout.write(l + '\n')) });
  const db = overrides.db ?? openDb(cfg.dbPath);
  const schemaVersion = migrate(db, now());
  const otpSender = overrides.otpSender ?? new ConsoleOtpSender({ log, echo: cfg.consoleOtpLog });
  const providers = {
    otp: otpSender,
    ai: overrides.aiProvider ?? new RefusalAiProvider(),
    payment: overrides.paymentProvider ?? new SandboxPaymentProvider(),
    notify: overrides.notifier ?? new JournalNotificationSender(),
  };
  const app = { cfg, now, db, log, providers, limiter: createLimiter(now), routes: [], startedAt: now(), schemaVersion, logLines };
  const metrics = { counts: new Map(), durations: new Map() };
  app.metrics = metrics;

  app.route = (method, pattern, opts, handler) => {
    if (typeof opts === 'function') [handler, opts] = [opts, {}];
    app.routes.push({ method, pattern, ...compile(pattern), opts, handler });
    // Les contrats des lots g1, g2, g3, i, j, j2 appellent des chemins sans préfixe /v1 (/payments, /plans, /community...) :
    // chaque route correspondante est aussi exposée sans préfixe, avec le même gestionnaire.
    const alias = /^\/v1\/(payments|plans|community|school|tutoring|support|status|promos|notifications|ecosystem|wellbeing)(\/|$)/.exec(pattern);
    if (alias) {
      const bare = pattern.slice(3);
      app.routes.push({ method, pattern: bare, ...compile(bare), opts, handler });
    }
  };

  for (const name of ['identity', 'sync', 'catalog', 'cms', 'packs', 'payments', 'engagement', 'ai', 'community', 'school', 'pilotage', 'admin']) {
    (await import(`./routes/${name}.mjs`)).register(app);
  }

  const clientIp = (req) => {
    if (cfg.trustProxy) {
      const f = req.headers['x-forwarded-for'];
      if (f) return String(f).split(',')[0].trim();
    }
    return req.socket.remoteAddress ?? '?';
  };

  function authenticate(req) {
    const h = req.headers.authorization;
    if (!h || !h.startsWith('Bearer ')) return null;
    const p = verifyToken(cfg.tokenSecrets, h.slice(7), Math.floor(now() / 1000));
    if (!p) throw new ApiError(401, 'unauthorized');
    const s = db.prepare('SELECT id, user_id, revoked_at FROM sessions WHERE id=?').get(p.sid);
    if (!s || s.revoked_at || s.user_id !== p.sub) throw new ApiError(401, 'unauthorized'); // déconnexion à distance effective immédiatement
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(p.sub);
    if (!u || u.status !== 'active') throw new ApiError(401, 'unauthorized');
    const t = now();
    if (t - (u.last_seen_at ?? 0) > 60000) {
      db.prepare('UPDATE users SET last_seen_at=? WHERE id=?').run(t, u.id);
      db.prepare('UPDATE sessions SET last_seen_at=? WHERE id=?').run(t, s.id);
    }
    db.prepare('INSERT OR IGNORE INTO user_days(user_id,day) VALUES(?,?)').run(u.id, new Date(t).toISOString().slice(0, 10));
    const roles = rolesOf(db, u.id);
    return {
      user: { id: u.id, email: u.email, phone: u.phone, displayName: u.display_name, birthYear: u.birth_year, country: u.country,
        isMinor: !!u.is_minor, guardianVerified: !!u.guardian_verified, roles, permissions: permissionsOf(roles) },
      sessionId: s.id,
    };
  }

  function readBody(req, max) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > max) {
          reject(new ApiError(413, 'too_large'));
          req.destroy();
        } else chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  function secHeaders(res, req, isStatic) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader(
      'Content-Security-Policy',
      isStatic
        ? "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        : "default-src 'none'; frame-ancestors 'none'",
    );
    if (cfg.production || req.headers['x-forwarded-proto'] === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    const origin = req.headers.origin;
    if (origin && cfg.corsOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Range, X-Consent');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Retry-After');
    }
  }

  const adminDir = cfg.adminDir || join(HERE, '..', 'admin');
  async function serveStatic(req, res, path) {
    let rel = path.replace(/^\/admin\/?/, '') || 'index.html';
    rel = normalize(decodeURIComponent(rel));
    if (rel.startsWith('..') || rel.includes('\0')) return false;
    const file = join(adminDir, rel);
    if (!file.startsWith(adminDir) || !existsSync(file)) return false;
    try {
      const data = await readFile(file);
      secHeaders(res, req, true);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Content-Length': data.length, 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : data);
      return true;
    } catch {
      return false;
    }
  }

  function send(res, status, body, headers = {}) {
    if (Buffer.isBuffer(body) || typeof body === 'string') {
      res.writeHead(status, { 'Content-Length': Buffer.byteLength(body), ...headers });
      res.end(body);
      return;
    }
    const data = body === undefined ? '' : JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(data), 'Cache-Control': 'no-store', ...headers });
    res.end(status === 204 ? undefined : data);
  }

  async function handle(req, res) {
    const started = now();
    const requestId = uid('r_').slice(0, 14);
    const url = new URL(req.url, 'http://x');
    const path = url.pathname;
    let status = 500;
    let label = 'unknown';
    res.setHeader('X-Request-Id', requestId);
    try {
      secHeaders(res, req, false);
      if (req.method === 'OPTIONS') {
        status = 204;
        return send(res, 204);
      }
      const ip = clientIp(req);
      if (path === '/admin' || path.startsWith('/admin/')) {
        label = '/admin';
        if (await serveStatic(req, res, path)) return void (status = 200);
        status = 404;
        return send(res, 404, { error: 'not_found' });
      }
      let match = null;
      let pathMismatch = false;
      for (const r of app.routes) {
        const m = r.re.exec(path);
        if (!m) continue;
        if (r.method !== req.method && !(req.method === 'HEAD' && r.method === 'GET')) {
          pathMismatch = true;
          continue;
        }
        match = { r, m };
        break;
      }
      if (!match) {
        status = pathMismatch ? 405 : 404;
        return send(res, status, { error: pathMismatch ? 'method_not_allowed' : 'not_found' });
      }
      const { r, m } = match;
      label = r.pattern;
      const opts = r.opts;
      const kind = opts.limit ?? (req.method === 'GET' ? 'default' : 'write');
      app.limiter.hit(`${kind}:${ip}`, cfg.limits[kind] ?? cfg.limits.default);
      const params = {};
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      const auth = opts.auth === false ? (req.headers.authorization && !opts.skipAuth ? authenticate(req) : null) : authenticate(req);
      if (opts.auth !== false && !auth) throw new ApiError(401, 'unauthorized');
      if (opts.perm && !can(auth?.user.roles ?? [], opts.perm)) throw new ApiError(403, 'forbidden');
      let raw = Buffer.alloc(0);
      let body = {};
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        raw = await readBody(req, opts.maxBody ?? cfg.maxBodyBytes);
        if (raw.length && !opts.rawBody) {
          try {
            body = JSON.parse(raw.toString('utf8'));
          } catch {
            throw new ApiError(400, 'invalid_json');
          }
        }
      }
      const ctx = { req, res, params, query: Object.fromEntries(url.searchParams), body, raw, ip, user: auth?.user ?? null, sessionId: auth?.sessionId ?? null, requestId };
      const out = await r.handler(ctx);
      if (out instanceof Reply) {
        status = out.status;
        return send(res, out.status, out.body, out.headers);
      }
      status = out === undefined ? 204 : 200;
      return send(res, status, out);
    } catch (e) {
      if (e instanceof ApiError) {
        status = e.status;
        const headers = e.status === 429 && e.detail?.retryAfterSec ? { 'Retry-After': String(e.detail.retryAfterSec) } : {};
        if (e.status === 429) app.abuseHook?.(req, clientIp(req), label);
        return send(res, e.status, { error: e.code, ...(e.detail && typeof e.detail === 'object' ? e.detail : e.detail ? { field: e.detail } : {}) }, headers);
      }
      status = 500;
      log.error('request.failed', { requestId, route: label, error: String(e?.message ?? e).slice(0, 200) });
      if (!res.headersSent) send(res, 500, { error: 'internal' });
      else res.end();
    } finally {
      const key = `${req.method}\u0000${label}\u0000${status}`;
      metrics.counts.set(key, (metrics.counts.get(key) ?? 0) + 1);
      const dkey = `${req.method}\u0000${label}`;
      const d = metrics.durations.get(dkey) ?? { sum: 0, n: 0 };
      d.sum += now() - started;
      d.n++;
      metrics.durations.set(dkey, d);
      if (label !== '/health' && label !== '/metrics') log.info('http', { requestId, method: req.method, route: label, status, ms: now() - started });
    }
  }

  // Abus : chaque 429 est consigné (sujet = empreinte de l'adresse, jamais l'adresse)
  app.abuseHook = (req, ip, route) => {
    db.prepare('INSERT INTO abuse_events(ts,kind,subject,meta) VALUES(?,?,?,?)').run(now(), 'rate_limited', sha256(ip).slice(0, 16), JSON.stringify({ route }));
  };

  const server = createServer((req, res) => void handle(req, res));
  server.requestTimeout = 30000;
  server.headersTimeout = 15000;
  app.handle = handle;
  app.server = server;
  app.listen = (port = cfg.port, host = cfg.host) =>
    new Promise((resolve) => server.listen(port, host, () => resolve(server.address().port)));
  app.close = () => new Promise((resolve) => {
    server.closeAllConnections?.();
    server.close(() => {
      try { db.close(); } catch {}
      resolve();
    });
  });
  return app;
}
