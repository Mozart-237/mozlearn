// Interfaces externes. Chaque fournisseur réel (SMS, e-mail, IA, Mobile Money) s'écrit en implémentant ces contrats.
import { randomBytes } from 'node:crypto';

/**
 * OtpSender : send({ kind: 'email'|'phone', to, code, purpose, lang }) -> Promise<{ delivered: boolean }>
 * À brancher plus tard (SMS, WhatsApp, e-mail transactionnel). Voir docs/architecture/DEPLOYMENT.md.
 */
export class ConsoleOtpSender {
  constructor({ log, echo = false } = {}) {
    this.outbox = []; // consulté par les tests : jamais exposé par l'API
    this.log = log;
    this.echo = echo;
  }
  async send(msg) {
    this.outbox.push({ ...msg });
    if (this.outbox.length > 1000) this.outbox.shift();
    // Le code n'apparaît dans le journal que si OTP_CONSOLE_LOG=1 (développement local) ; jamais le contact en clair.
    if (this.echo) this.log?.info('otp.console', { kind: msg.kind, purpose: msg.purpose, code: msg.code, to: '***' });
    return { delivered: true };
  }
  last(to) {
    return [...this.outbox].reverse().find((m) => m.to === to);
  }
}

/**
 * AiProvider : complete({ messages, lang, userId }) -> Promise<{ text, model, sources? }> ; lance une Error('ai_unavailable') si refus.
 * Le fournisseur par défaut REFUSE toute demande : aucune réponse n'est inventée.
 */
export class RefusalAiProvider {
  name = 'local-refusal';
  async complete() {
    const e = new Error('ai_unavailable');
    e.code = 'ai_unavailable';
    throw e;
  }
}

/**
 * PaymentProvider (Mobile Money, carte, agrégateur) :
 *  initiate({ payment, plan, phone }) -> { externalRef, state: 'pending'|'failed' }
 *  fetchStatus(externalRef) -> { state: 'pending'|'confirmed'|'failed'|'unknown', amount?, currency? }  (réconciliation)
 *  refund({ payment, reason }) -> { accepted: boolean }
 * Le fournisseur « sandbox » ne confirme JAMAIS de lui-même : seule une notification signée (webhook) ou fetchStatus peut le faire.
 */
export class SandboxPaymentProvider {
  name = 'sandbox';
  statuses = new Map(); // simulation de test : externalRef -> état distant
  async initiate() {
    return { externalRef: 'sbx_' + randomBytes(9).toString('hex'), state: 'pending' };
  }
  async fetchStatus(externalRef) {
    return this.statuses.get(externalRef) ?? { state: 'pending' };
  }
  async refund() {
    return { accepted: true };
  }
}

/** NotificationSender : send({ userId, channel, category, title, body }) -> { delivered } ; « journal » par défaut (rien n'est envoyé). */
export class JournalNotificationSender {
  constructor() {
    this.sent = [];
  }
  async send(n) {
    this.sent.push(n);
    return { delivered: false, simulated: true };
  }
}
