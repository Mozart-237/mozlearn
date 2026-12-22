// Journaux structurés (une ligne JSON). Aucune donnée personnelle : les clés sensibles sont masquées.
const SENSITIVE = /(email|phone|code|token|authorization|password|secret|body|signature|name|contact|ip)/i;
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

export function redact(value, depth = 0) {
  if (depth > 3 || value == null) return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = SENSITIVE.test(k) ? '[masqué]' : redact(v, depth + 1);
    return out;
  }
  if (typeof value === 'string' && value.length > 200) return value.slice(0, 200) + '…';
  return value;
}

export function createLogger({ level = 'info', sink = (line) => process.stdout.write(line + '\n'), now = Date.now } = {}) {
  const min = LEVELS[level] ?? 20;
  const log = (lvl, msg, fields = {}) => {
    if (LEVELS[lvl] < min) return;
    sink(JSON.stringify({ ts: new Date(now()).toISOString(), level: lvl, msg, ...redact(fields) }));
  };
  return {
    debug: (m, f) => log('debug', m, f),
    info: (m, f) => log('info', m, f),
    warn: (m, f) => log('warn', m, f),
    error: (m, f) => log('error', m, f),
  };
}
