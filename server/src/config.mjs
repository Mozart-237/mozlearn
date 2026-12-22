// Configuration : tout vient de variables d'environnement (voir .env.example). Aucun secret dans le code.
import { randomBytes } from 'node:crypto';

const list = (v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);
const n = (v, d) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));

export function loadConfig(env = process.env, overrides = {}) {
  const production = env.NODE_ENV === 'production';
  const need = (name) => {
    if (env[name]) return env[name];
    if (production) throw new Error(`Variable d'environnement obligatoire manquante : ${name}`);
    return randomBytes(32).toString('hex'); // éphémère : tout est invalidé au redémarrage (dev/test uniquement)
  };
  const cfg = {
    production,
    port: n(env.PORT, 8080),
    host: env.HOST || '0.0.0.0',
    dbPath: env.DB_PATH || './data/mozlearn.db',
    // Les premiers secrets signent, tous vérifient : rotation = ajouter un nouveau secret en tête.
    tokenSecrets: list(env.TOKEN_SECRETS).length ? list(env.TOKEN_SECRETS) : [need('TOKEN_SECRET')],
    otpPepper: need('OTP_PEPPER'),
    receiptSecret: need('RECEIPT_SECRET'),
    paymentWebhookSecret: env.PAYMENT_WEBHOOK_SECRET || (production ? '' : need('PAYMENT_WEBHOOK_SECRET')),
    metricsToken: env.METRICS_TOKEN || '',
    adminEmails: list(env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
    corsOrigins: list(env.CORS_ORIGINS),
    trustProxy: env.TRUST_PROXY === '1',
    accessTtlSec: n(env.ACCESS_TTL_SEC, 900),
    refreshTtlSec: n(env.REFRESH_TTL_SEC, 30 * 86400),
    otpTtlSec: n(env.OTP_TTL_SEC, 600),
    otpMaxAttempts: n(env.OTP_MAX_ATTEMPTS, 5),
    otpCooldownSec: n(env.OTP_COOLDOWN_SEC, 60),
    otpPerTargetPerHour: n(env.OTP_PER_TARGET_HOUR, 5),
    maxSessions: n(env.MAX_SESSIONS, 3),
    // Âge sous lequel le consentement parental est exigé. Défaut = âge du RGPD art. 8 ; à fixer par pays après avis juridique.
    minorAge: n(env.MINOR_AGE, 16),
    otpProvider: env.OTP_PROVIDER || 'console',
    aiProvider: env.AI_PROVIDER || 'local',
    paymentProvider: env.PAYMENT_PROVIDER || 'sandbox',
    aiDailyQuota: n(env.AI_DAILY_QUOTA, 10),
    aiPremiumQuota: n(env.AI_PREMIUM_QUOTA, 100),
    limits: {
      // requêtes par fenêtre de 60 s et par adresse (anonymisée en mémoire)
      default: n(env.RATE_LIMIT_DEFAULT, 240),
      auth: n(env.RATE_LIMIT_AUTH, 20),
      write: n(env.RATE_LIMIT_WRITE, 120),
    },
    maxBodyBytes: n(env.MAX_BODY_BYTES, 1_000_000),
    adminDir: env.ADMIN_DIR || '',
    logLevel: env.LOG_LEVEL || 'info',
    consoleOtpLog: env.OTP_CONSOLE_LOG === '1',
    version: '1.0.0',
  };
  if (production && cfg.otpProvider === 'console' && env.ALLOW_CONSOLE_OTP !== '1') {
    throw new Error('OTP_PROVIDER=console est interdit en production (brancher un fournisseur SMS/e-mail, voir docs/architecture/DEPLOYMENT.md)');
  }
  return { ...cfg, ...overrides, limits: { ...cfg.limits, ...(overrides.limits ?? {}) } };
}
