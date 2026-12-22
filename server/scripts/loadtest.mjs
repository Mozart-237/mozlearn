// Test de charge simple (node:http, sans dépendance).
// Usage : node scripts/loadtest.mjs [--url http://127.0.0.1:8080] [--path /v1/packs] [--concurrency 50] [--duration 10] [--token JETON]
// Rapporte débit, taux d'erreur et latences p50/p95/p99. Ne mesure QUE ce qu'il envoie : à lancer contre un environnement de test.
import http from 'node:http';
import https from 'node:https';

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : d;
};
export async function loadtest({ url = 'http://127.0.0.1:8080', path = '/v1/packs', concurrency = 50, duration = 10, token = '' } = {}) {
  const target = new URL(path, url);
  const lib = target.protocol === 'https:' ? https : http;
  const agent = new lib.Agent({ keepAlive: true, maxSockets: concurrency });
  const lat = [];
  const codes = new Map();
  let errors = 0;
  const end = Date.now() + duration * 1000;
  const one = () => new Promise((resolve) => {
    const t0 = process.hrtime.bigint();
    const req = lib.get(target, { agent, headers: token ? { Authorization: `Bearer ${token}` } : {} }, (res) => {
      res.resume();
      res.on('end', () => {
        lat.push(Number(process.hrtime.bigint() - t0) / 1e6);
        codes.set(res.statusCode, (codes.get(res.statusCode) ?? 0) + 1);
        if (res.statusCode >= 500) errors++;
        resolve();
      });
    });
    req.on('error', () => { errors++; resolve(); });
    req.setTimeout(10000, () => req.destroy());
  });
  const worker = async () => { while (Date.now() < end) await one(); };
  const started = Date.now();
  await Promise.all(Array.from({ length: concurrency }, worker));
  agent.destroy();
  lat.sort((a, b) => a - b);
  const q = (p) => (lat.length ? Math.round(lat[Math.min(lat.length - 1, Math.floor(lat.length * p))] * 100) / 100 : null);
  const secs = (Date.now() - started) / 1000;
  return { target: target.href, concurrency, requests: lat.length, rps: Math.round(lat.length / secs), errors5xx: errors, statusCodes: Object.fromEntries(codes), latencyMs: { p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1) } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await loadtest({ url: arg('url', 'http://127.0.0.1:8080'), path: arg('path', '/v1/packs'), concurrency: Number(arg('concurrency', 50)), duration: Number(arg('duration', 10)), token: arg('token', '') });
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.errors5xx > 0 ? 1 : 0);
}
