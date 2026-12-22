import { createApp } from '../src/app.mjs';

let n = 0;
export async function start(opts = {}) {
  const clock = { t: Date.now() };
  const logs = [];
  const app = await createApp({
    config: { dbPath: ':memory:', otpCooldownSec: 0, otpPerTargetPerHour: 1000, adminEmails: ['admin@example.test'], paymentWebhookSecret: 'whsec_test', ...(opts.config ?? {}), limits: { default: 1e6, auth: 1e6, write: 1e6, ...(opts.config?.limits ?? {}) } },
    now: () => clock.t,
    logSink: (l) => logs.push(l),
    ...(opts.deps ?? {}),
  });
  const port = await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${port}`;
  const api = async (method, path, body, token, headers = {}) => {
    const h = { ...headers };
    if (token) h.Authorization = `Bearer ${token}`;
    let payload;
    if (body !== undefined) {
      payload = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
      h['Content-Type'] = h['Content-Type'] ?? 'application/json';
    }
    const r = await fetch(base + path, { method, headers: h, body: payload });
    const buf = Buffer.from(await r.arrayBuffer());
    const ct = r.headers.get('content-type') ?? '';
    return { status: r.status, headers: r.headers, buf, body: ct.includes('json') && buf.length && r.status !== 206 ? JSON.parse(buf.toString()) : buf.toString() };
  };
  const outbox = app.providers.otp.outbox;
  const login = async (email, device = {}) => {
    await api('POST', '/v1/identity/email/request', { email });
    const code = app.providers.otp.last(email).code;
    const r = await api('POST', '/v1/identity/email/verify', { email, code, ...device });
    if (r.status !== 200) throw new Error('login failed ' + JSON.stringify(r.body));
    return { ...r.body, id: r.body.remoteId };
  };
  const setRoles = (userId, roles) => {
    app.db.prepare('DELETE FROM user_roles WHERE user_id=?').run(userId);
    for (const r of ['learner', ...roles]) app.db.prepare('INSERT OR IGNORE INTO user_roles(user_id,role,granted_at) VALUES(?,?,?)').run(userId, r, clock.t);
  };
  const user = async (roles = [], extra = {}) => {
    const u = await login(`u${++n}_${Math.random().toString(36).slice(2, 7)}@example.test`, extra);
    if (roles.length) setRoles(u.id, roles);
    return u;
  };
  const adult = async (roles = []) => {
    const u = await user(roles);
    await api('PUT', '/v1/me', { birthYear: 1990 }, u.token);
    return u;
  };
  const refresh = async (u) => (await api('POST', '/v1/identity/token/refresh', { refreshToken: u.refreshToken })).body.token;
  return { app, api, refresh, login, user, adult, setRoles, clock, logs, outbox, base, close: () => app.close() };
}
