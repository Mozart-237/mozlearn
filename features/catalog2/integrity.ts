// Lot b1 / section 19 : intégrité académique et sécurité de l'information, côté application (fonctions pures).
// Ce sont des indices à afficher avec prudence, jamais des accusations.

export const CHARTER_VERSION = '2026-1';

// ---- Filigrane / identité sur les contenus sensibles ----
export function hash32(text: string): number {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return h >>> 0;
}

/** Identifiant court et non réversible affiché sur le contenu (ex. « ML-7K3QF2 »), jamais le nom ni le téléphone. */
export function watermarkId(userId: string): string {
  return `ML-${hash32(`mozlearn:${userId}`).toString(36).toUpperCase().padStart(6, '0').slice(-6)}`;
}

export type WatermarkTile = { text: string; top: number; start: number; rotate: number };

/** Pose le filigrane : positions déterministes (même contenu + même utilisateur = même tracé), en pourcentages. */
export function watermarkTiles(userId: string, contentKey: string, dateLabel: string, count: number = 6): WatermarkTile[] {
  const base = hash32(`${userId}|${contentKey}`);
  const text = `${watermarkId(userId)} · ${dateLabel}`;
  const tiles: WatermarkTile[] = [];
  for (let i = 0; i < count; i += 1) {
    const h = hash32(`${base}:${i}`);
    tiles.push({
      text,
      top: Math.round(((i + 0.5) / count) * 100 - 4 + (h % 7)),
      start: 4 + (Math.floor(h / 7) % 40),
      rotate: -18 + (Math.floor(h / 280) % 9),
    });
  }
  return tiles;
}

// ---- Contenu à usage unique ----
export type SingleUseState = 'available' | 'consumed';
export function singleUseKey(kind: string, id: string): string {
  return `${kind}:${id}`;
}
export function singleUseState(consumedAt: number | null | undefined): SingleUseState {
  return consumedAt ? 'consumed' : 'available';
}

// ---- Rappel d'intégrité ----
export const REMINDER_COOLDOWN_MS = 24 * 3600 * 1000;
/** Le rappel s'affiche avant un contenu sensible si la charte n'est pas acceptée à la version courante
 * ou si le dernier rappel date de plus d'un jour. */
export function integrityReminderDue(opts: { sensitive: boolean; charterVersion: string | null; lastShownAt: number | null; now: number }): boolean {
  if (!opts.sensitive) return false;
  if (opts.charterVersion !== CHARTER_VERSION) return true;
  return !opts.lastShownAt || opts.now - opts.lastShownAt >= REMINDER_COOLDOWN_MS;
}

// ---- Détection d'anomalies simples ----
export type AnswerSample = { timeMs: number | null; answer: string | null; correct: boolean | null };
export type AnomalyCode = 'too_fast' | 'uniform_answers' | 'perfect_fast' | 'rapid_consumption';
export type Anomaly = { code: AnomalyCode; ratio?: number; count?: number };

export const ANOMALY_RULES = {
  minAnswers: 8,
  fastMs: 1500,
  fastShare: 0.6,
  uniformShare: 0.9,
  perfectAvgMs: 3000,
  burstWindowMs: 60_000,
  burstCount: 5,
};

export function detectAnomalies(samples: AnswerSample[]): Anomaly[] {
  const out: Anomaly[] = [];
  const n = samples.length;
  if (n < ANOMALY_RULES.minAnswers) return out;
  const timed = samples.filter((s) => s.timeMs !== null && s.timeMs !== undefined);
  if (timed.length >= ANOMALY_RULES.minAnswers) {
    const fast = timed.filter((s) => (s.timeMs as number) < ANOMALY_RULES.fastMs).length / timed.length;
    if (fast >= ANOMALY_RULES.fastShare) out.push({ code: 'too_fast', ratio: Math.round(fast * 100) / 100 });
    const avg = timed.reduce((s, x) => s + (x.timeMs as number), 0) / timed.length;
    const graded = samples.filter((s) => s.correct !== null);
    if (graded.length >= ANOMALY_RULES.minAnswers && graded.every((s) => s.correct) && avg < ANOMALY_RULES.perfectAvgMs) out.push({ code: 'perfect_fast' });
  }
  const answered = samples.filter((s) => s.answer);
  if (answered.length >= ANOMALY_RULES.minAnswers + 2) {
    const counts = new Map<string, number>();
    for (const s of answered) counts.set(s.answer as string, (counts.get(s.answer as string) ?? 0) + 1);
    const top = Math.max(...counts.values()) / answered.length;
    if (top >= ANOMALY_RULES.uniformShare) out.push({ code: 'uniform_answers', ratio: Math.round(top * 100) / 100 });
  }
  return out;
}

/** Consommations de contenus à usage unique trop rapprochées (indice de collecte massive). */
export function detectBurst(consumedAt: number[]): Anomaly | null {
  const t = [...consumedAt].sort((a, b) => a - b);
  for (let i = 0; i + ANOMALY_RULES.burstCount - 1 < t.length; i += 1) {
    if (t[i + ANOMALY_RULES.burstCount - 1] - t[i] <= ANOMALY_RULES.burstWindowMs) return { code: 'rapid_consumption', count: ANOMALY_RULES.burstCount };
  }
  return null;
}

// ---- Vérification d'une annonce par source officielle ----
export type LinkVerdict = 'official' | 'unknown';
export type LinkWarning = 'not_https' | 'ip_address' | 'shortener' | 'lookalike' | 'punycode' | 'invalid';
export type LinkCheck = { verdict: LinkVerdict; host: string | null; matched: string | null; warnings: LinkWarning[] };

const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'cutt.ly', 'is.gd', 'wa.me', 'rb.gy'];

export function parseHost(url: string): { host: string; https: boolean } | null {
  const m = url.trim().match(/^(https?):\/\/([^/?#\s:]+)(?::\d+)?(?:[/?#]|$)/i) ?? (/^[a-z0-9.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(url.trim()) ? ['', 'http', url.trim().split(/[/?#]/)[0]] : null);
  if (!m) return null;
  return { host: m[2].toLowerCase().replace(/^www\./, ''), https: m[1].toLowerCase() === 'https' && /^https:/i.test(url.trim()) };
}

/** `domains` : domaines officiels connus (avec ou sans chemin, ex. « careers.un.org/ypp »).
 * « official » seulement si l'hôte est le domaine officiel ou l'un de ses sous-domaines.
 * Un résultat « unknown » ne prouve PAS que l'annonce est fausse : il faut confirmer sur le site officiel. */
export function checkLink(url: string, domains: string[]): LinkCheck {
  const p = parseHost(url);
  if (!p) return { verdict: 'unknown', host: null, matched: null, warnings: ['invalid'] };
  const warnings: LinkWarning[] = [];
  if (!p.https) warnings.push('not_https');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(p.host)) warnings.push('ip_address');
  if (SHORTENERS.includes(p.host)) warnings.push('shortener');
  if (p.host.split('.').some((l) => l.startsWith('xn--'))) warnings.push('punycode');
  let matched: string | null = null;
  for (const raw of domains) {
    const d = raw.split('/')[0].toLowerCase().replace(/^www\./, '');
    if (!d) continue;
    if (p.host === d || p.host.endsWith(`.${d}`)) {
      matched = raw;
      break;
    }
    const core = d.split('.')[0];
    if (core.length >= 3 && p.host.includes(core) && !warnings.includes('lookalike')) warnings.push('lookalike');
  }
  return { verdict: matched ? 'official' : 'unknown', host: p.host, matched, warnings: matched ? warnings.filter((w) => w !== 'lookalike') : warnings };
}
