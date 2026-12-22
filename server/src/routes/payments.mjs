// Monétisation (docs/api/i.md) : plans configurables, paiement idempotent, webhook SIGNÉ, réconciliation, droits d'accès, remboursement.
// Règle absolue : un droit d'accès n'est créé QUE par applyPaymentEvent(), appelé depuis un webhook à signature vérifiée
// ou depuis la réconciliation (interrogation directe du fournisseur). Jamais depuis une requête de l'application.
import { createHmac } from 'node:crypto';
import { ApiError, Reply, str, optStr, oneOf, obj, num, int, id as vId, uid, safeEq, json, hmac, DAY } from '../util.mjs';
import { audit, putSync, requireGuardianIfMinor, abuse, page } from '../lib.mjs';
import { tx } from '../db.mjs';
import { hasEntitlement } from './packs.mjs';

export const signWebhook = (secret, raw, t) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;
const FROM_FOR_CONFIRM = ['created', 'pending', 'expired', 'failed'];

export function register(app) {
  const { db, cfg, now, providers } = app;

  const planOut = (p) => ({ id: p.id, kind: p.kind, code: p.code, title: p.title, priceAmount: p.price_amount, priceCurrency: p.price_currency, country: p.country, examDate: p.exam_date, durationDays: p.duration_days, active: !!p.active });
  app.route('GET', '/v1/plans', { auth: false }, (ctx) => {
    const c = (ctx.query.country ?? '*').toUpperCase();
    return { simulated: false, plans: db.prepare("SELECT * FROM plans WHERE active=1 AND (country='*' OR country=?) ORDER BY price_amount").all(c).map(planOut) };
  });

  const paymentOut = (p) => ({ id: p.id, planId: p.plan_id, state: p.state, amount: p.amount, currency: p.currency, createdAt: p.created_at });

  app.route('POST', '/v1/payments', async (ctx) => {
    const b = obj(ctx.body);
    const idem = str(b.idemKey, 'idemKey', { max: 80 });
    const prior = db.prepare('SELECT * FROM payments WHERE user_id=? AND idem_key=?').get(ctx.user.id, idem);
    if (prior) return { simulated: providers.payment.name === 'sandbox', externalRef: prior.external_ref, state: prior.state === 'created' ? 'pending' : prior.state }; // rejeu hors-ligne : même réponse
    requireGuardianIfMinor(ctx.user); // un mineur ne paie jamais sans accord parental vérifié
    const paymentId = vId(b.paymentId, 'paymentId');
    const plan = db.prepare('SELECT * FROM plans WHERE id=? AND active=1').get(vId(b.planId, 'planId'));
    if (!plan) throw new ApiError(404, 'plan_not_found');
    if (plan.price_amount == null || !plan.price_currency) throw new ApiError(409, 'plan_not_payable');
    const method = oneOf(b.method, 'method', ['mobile_money', 'card', 'voucher', 'agent', 'operator_bill']);
    const phone = method === 'mobile_money' ? str(String(b.phone ?? '').replace(/[\s.-]/g, ''), 'phone', { re: /^\+[1-9][0-9]{7,14}$/ }) : null;
    if (db.prepare('SELECT 1 FROM payments WHERE id=?').get(paymentId)) throw new ApiError(409, 'payment_id_taken');
    const t = now();
    db.prepare('INSERT INTO payments(id,user_id,plan_id,idem_key,method,operator,phone_last2,payer_kind,state,amount,currency,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      paymentId, ctx.user.id, plan.id, idem, method, optStr(b.operator, 'operator', { max: 40 }), phone ? phone.slice(-2) : null, oneOf(b.payerKind ?? 'self', 'payerKind', ['self', 'third_party']), 'created', plan.price_amount, plan.price_currency, t, t,
    );
    let init;
    try {
      init = await providers.payment.initiate({ payment: { id: paymentId, amount: plan.price_amount, currency: plan.price_currency, method, operator: b.operator }, plan: planOut(plan), phone });
    } catch {
      init = { state: 'failed' };
    }
    db.prepare('UPDATE payments SET state=?, external_ref=?, updated_at=? WHERE id=?').run(init.state === 'pending' ? 'pending' : 'failed', init.externalRef ?? null, now(), paymentId);
    return { simulated: providers.payment.name === 'sandbox', externalRef: init.externalRef ?? null, state: init.state === 'pending' ? 'pending' : 'failed', ...(init.state === 'pending' ? {} : { error: 'provider_failed' }) };
  });

  function receipt(p) {
    const ent = db.prepare('SELECT * FROM entitlements WHERE payment_id=?').get(p.id);
    const body = { paymentId: p.id, userId: p.user_id, planId: p.plan_id, validUntil: ent?.valid_until ?? null, issuedAt: p.confirmed_at, number: 'R-' + p.id.slice(-10).toUpperCase() };
    return { ...body, alg: 'HS256', signature: hmac(cfg.receiptSecret, json(body)) };
  }
  const own = (ctx) => {
    const p = db.prepare('SELECT * FROM payments WHERE id=? AND user_id=?').get(ctx.params.id, ctx.user.id);
    if (!p) throw new ApiError(404, 'not_found');
    return p;
  };
  app.route('GET', '/v1/payments/:id', (ctx) => {
    const p = own(ctx);
    return { simulated: providers.payment.name === 'sandbox', state: p.state, receipt: p.state === 'confirmed' ? receipt(p) : null };
  });
  app.route('GET', '/v1/payments', (ctx) => ({ payments: db.prepare('SELECT * FROM payments WHERE user_id=? ORDER BY created_at DESC LIMIT 100').all(ctx.user.id).map(paymentOut) }));
  app.route('POST', '/v1/payments/:id/cancel', (ctx) => {
    const p = own(ctx);
    if (!['created', 'pending'].includes(p.state)) return { simulated: providers.payment.name === 'sandbox', cancelled: false };
    db.prepare("UPDATE payments SET state='cancelled', updated_at=? WHERE id=?").run(now(), p.id);
    return { simulated: providers.payment.name === 'sandbox', cancelled: true };
  });
  app.route('POST', '/v1/payments/:id/refund', (ctx) => {
    const p = own(ctx);
    if (p.state !== 'confirmed') throw new ApiError(409, 'bad_state', { state: p.state });
    if (!db.prepare("SELECT 1 FROM refund_requests WHERE payment_id=? AND status='requested'").get(p.id)) {
      db.prepare('INSERT INTO refund_requests(id,payment_id,user_id,reason,created_at) VALUES(?,?,?,?,?)').run(uid('rf_'), p.id, ctx.user.id, optStr(ctx.body.reason, 'reason', { max: 500 }), now());
    }
    return { simulated: providers.payment.name === 'sandbox', accepted: true }; // « accepted » = demande enregistrée ; le remboursement est exécuté par le support
  });

  function revokeEntitlement(p) {
    const e = db.prepare('SELECT * FROM entitlements WHERE payment_id=? AND revoked_at IS NULL').get(p.id);
    if (!e) return;
    db.prepare('UPDATE entitlements SET revoked_at=? WHERE id=?').run(now(), e.id);
    putSync(app, p.user_id, 'entitlements', e.id, 'upsert', { id: e.id, planId: e.plan_id, validUntil: e.valid_until, revoked: true, updated_at: now() });
  }

  /** Seul point d'octroi. Idempotent par eventId ; double octroi impossible (entitlements.payment_id UNIQUE). */
  function applyPaymentEvent(ev) {
    return tx(db, () => {
      const t = now();
      if (db.prepare('SELECT 1 FROM payment_events WHERE event_id=?').get(ev.eventId)) return { outcome: 'duplicate' };
      const p = db.prepare('SELECT * FROM payments WHERE external_ref=?').get(ev.externalRef);
      const record = (outcome) => {
        db.prepare('INSERT INTO payment_events(event_id,payment_id,type,outcome,ts) VALUES(?,?,?,?,?)').run(ev.eventId, p?.id ?? null, ev.type, outcome, t);
        return { outcome };
      };
      if (!p) return record('unknown_payment');
      if (ev.type === 'payment.confirmed') {
        if (p.state === 'confirmed') return record('already_confirmed');
        if (!FROM_FOR_CONFIRM.includes(p.state)) {
          if (p.state === 'cancelled') abuse(app, 'payment_after_cancel', p.id);
          return record(`ignored_state_${p.state}`);
        }
        if (ev.amount !== p.amount || ev.currency !== p.currency) {
          abuse(app, 'payment_mismatch', p.id, { expected: p.amount, got: ev.amount });
          return record('amount_mismatch'); // aucun octroi
        }
        const plan = db.prepare('SELECT * FROM plans WHERE id=?').get(p.plan_id);
        const until = plan.duration_days ? t + plan.duration_days * DAY : plan.exam_date ? Date.parse(plan.exam_date + 'T23:59:59Z') : null;
        db.prepare("UPDATE payments SET state='confirmed', confirmed_at=?, updated_at=? WHERE id=?").run(t, t, p.id);
        const eid = uid('e_');
        const ins = db.prepare('INSERT OR IGNORE INTO entitlements(id,user_id,plan_id,payment_id,granted_at,valid_until) VALUES(?,?,?,?,?,?)').run(eid, p.user_id, p.plan_id, p.id, t, until);
        if (ins.changes) putSync(app, p.user_id, 'entitlements', eid, 'upsert', { id: eid, planId: p.plan_id, validUntil: until, revoked: false, updated_at: t });
        audit(app, null, 'payment.confirmed', p.id, { plan: p.plan_id });
        return record('confirmed');
      }
      if (ev.type === 'payment.failed') {
        if (['created', 'pending'].includes(p.state)) db.prepare("UPDATE payments SET state='failed', updated_at=? WHERE id=?").run(t, p.id);
        return record('failed');
      }
      if (ev.type === 'payment.refunded' || ev.type === 'payment.disputed') {
        if (p.state !== 'confirmed') return record(`ignored_state_${p.state}`);
        db.prepare('UPDATE payments SET state=?, updated_at=? WHERE id=?').run(ev.type === 'payment.refunded' ? 'refunded' : 'disputed', t, p.id);
        revokeEntitlement(p);
        audit(app, null, ev.type, p.id);
        return record(ev.type.slice(8));
      }
      return record('unsupported_type');
    });
  }
  app.applyPaymentEvent = applyPaymentEvent;

  // Webhook : corps brut + en-tête X-MozLearn-Signature "t=<secondes>,v1=<hex>" ; tolérance 5 min (anti-rejeu).
  // Un fournisseur réel est branché par un adaptateur qui traduit son format vers ce corps et signe de la même façon (DEPLOYMENT.md).
  app.route('POST', '/v1/webhooks/payments', { auth: false, rawBody: true, limit: 'default' }, (ctx) => {
    const secret = cfg.paymentWebhookSecret;
    if (!secret) throw new ApiError(503, 'unavailable', { reason: 'webhook_secret_not_configured' });
    const h = String(ctx.req.headers['x-mozlearn-signature'] ?? '');
    const m = /^t=(\d{9,12}),v1=([0-9a-f]{64})$/.exec(h);
    const bad = () => {
      abuse(app, 'webhook_bad_signature', 'ip');
      throw new ApiError(401, 'invalid_signature');
    };
    if (!m) bad();
    if (Math.abs(now() / 1000 - Number(m[1])) > 300) bad();
    const expected = createHmac('sha256', secret).update(`${m[1]}.`).update(ctx.raw).digest('hex');
    if (!safeEq(expected, m[2])) bad();
    let ev;
    try {
      ev = JSON.parse(ctx.raw.toString('utf8'));
    } catch {
      throw new ApiError(400, 'invalid_json');
    }
    obj(ev);
    const e = {
      eventId: str(ev.eventId, 'eventId', { max: 100 }), type: oneOf(ev.type, 'type', ['payment.confirmed', 'payment.failed', 'payment.refunded', 'payment.disputed']),
      externalRef: str(ev.externalRef, 'externalRef', { max: 100 }), amount: ev.amount == null ? null : num(ev.amount, 'amount', { min: 0 }), currency: optStr(ev.currency, 'currency', { max: 3 }),
    };
    return new Reply(200, applyPaymentEvent(e));
  });

  app.route('GET', '/v1/entitlements', (ctx) => ({
    active: hasEntitlement(db, ctx.user.id, now()),
    entitlements: db.prepare('SELECT * FROM entitlements WHERE user_id=? ORDER BY granted_at DESC').all(ctx.user.id).map((e) => ({ id: e.id, planId: e.plan_id, grantedAt: e.granted_at, validUntil: e.valid_until, revoked: !!e.revoked_at })),
  }));

  app.route('POST', '/v1/promos/validate', (ctx) => {
    const code = str(ctx.body.code, 'code', { max: 40 }).toUpperCase();
    const p = db.prepare('SELECT * FROM promos WHERE code=?').get(code);
    if (!p || !p.active || (p.expires_at && p.expires_at < now())) return { simulated: false, valid: false, label: '', trial: false, reason: 'unknown_or_expired' };
    return { simulated: false, valid: true, label: p.label, trial: !!p.trial_days };
  });

  // ---- Administration
  app.route('GET', '/v1/admin/plans', { perm: 'payments.read' }, () => ({ plans: db.prepare('SELECT * FROM plans ORDER BY updated_at DESC').all().map(planOut) }));
  const savePlan = (ctx, planId, existing) => {
    const b = obj(ctx.body);
    const kind = oneOf(b.kind, 'kind', ['free', 'monthly', 'annual', 'exam_pack', 'day', 'week', 'family', 'school']);
    const price = b.priceAmount == null ? null : num(b.priceAmount, 'priceAmount', { min: 0 });
    const cur = b.priceCurrency == null ? null : str(b.priceCurrency, 'priceCurrency', { re: /^[A-Z]{3}$/ });
    if ((price == null) !== (cur == null)) throw new ApiError(400, 'invalid', 'price');
    const dur = b.durationDays == null ? null : int(b.durationDays, 'durationDays', { min: 1, max: 3660 });
    const examDate = optStr(b.examDate, 'examDate', { re: /^\d{4}-\d{2}-\d{2}$/ });
    if (kind !== 'free' && price != null && !dur && !examDate) throw new ApiError(400, 'invalid', 'durationDays_or_examDate'); // jamais de durée inventée
    db.prepare(`INSERT INTO plans(id,kind,code,title,price_amount,price_currency,country,exam_date,duration_days,active,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,code=excluded.code,title=excluded.title,price_amount=excluded.price_amount,price_currency=excluded.price_currency,country=excluded.country,exam_date=excluded.exam_date,duration_days=excluded.duration_days,active=excluded.active,updated_at=excluded.updated_at`).run(
      planId, kind, str(b.code, 'code', { max: 40 }), str(b.title, 'title', { max: 120 }), price, cur, str(b.country ?? '*', 'country', { re: /^(\*|[A-Z]{2})$/ }), examDate, dur, b.active === false ? 0 : 1, now(),
    );
    audit(app, ctx.user, existing ? 'plan.update' : 'plan.create', planId);
    return { id: planId };
  };
  app.route('POST', '/v1/admin/plans', { perm: 'plans.manage' }, (ctx) => savePlan(ctx, vId(ctx.body.id), false));
  app.route('PUT', '/v1/admin/plans/:id', { perm: 'plans.manage' }, (ctx) => savePlan(ctx, ctx.params.id, true));
  app.route('POST', '/v1/admin/promos', { perm: 'plans.manage' }, (ctx) => {
    const b = obj(ctx.body);
    db.prepare('INSERT OR REPLACE INTO promos(code,label,trial_days,active,expires_at) VALUES(?,?,?,?,?)').run(str(b.code, 'code', { max: 40 }).toUpperCase(), str(b.label, 'label', { max: 120 }), b.trialDays == null ? null : int(b.trialDays, 'trialDays', { min: 1, max: 365 }), b.active === false ? 0 : 1, b.expiresAt == null ? null : int(b.expiresAt, 'expiresAt', { min: 0 }));
    audit(app, ctx.user, 'promo.upsert', String(b.code).toUpperCase());
    return { ok: true };
  });
  app.route('GET', '/v1/admin/payments', { perm: 'payments.read' }, (ctx) => {
    const { limit, offset } = page(ctx.query);
    const rows = ctx.query.state ? db.prepare('SELECT * FROM payments WHERE state=? ORDER BY created_at DESC LIMIT ? OFFSET ?').all(ctx.query.state, limit, offset) : db.prepare('SELECT * FROM payments ORDER BY created_at DESC LIMIT ? OFFSET ?').all(limit, offset);
    return {
      payments: rows.map((p) => ({ ...paymentOut(p), userId: p.user_id, method: p.method, operator: p.operator, externalRef: p.external_ref })),
      refundRequests: db.prepare("SELECT * FROM refund_requests WHERE status='requested' ORDER BY created_at").all(),
    };
  });
  app.route('POST', '/v1/admin/payments/:id/refund', { perm: 'payments.refund' }, async (ctx) => {
    const p = db.prepare('SELECT * FROM payments WHERE id=?').get(ctx.params.id);
    if (!p) throw new ApiError(404, 'not_found');
    if (p.state !== 'confirmed') throw new ApiError(409, 'bad_state', { state: p.state });
    const r = await providers.payment.refund({ payment: p, reason: optStr(ctx.body.reason, 'reason', { max: 300 }) });
    if (!r.accepted) throw new ApiError(502, 'provider_refused');
    const out = applyPaymentEvent({ eventId: `refund:${p.id}`, type: 'payment.refunded', externalRef: p.external_ref });
    db.prepare("UPDATE refund_requests SET status='done', handled_by=? WHERE payment_id=?").run(ctx.user.id, p.id);
    audit(app, ctx.user, 'payment.refund', p.id);
    return out;
  });
  // Réconciliation : interroge le fournisseur pour chaque paiement resté « pending » (webhook perdu) ; idempotente.
  app.route('POST', '/v1/admin/payments/reconcile', { perm: 'payments.refund' }, async (ctx) => {
    const olderMs = int(ctx.body.olderThanMin ?? 10, 'olderThanMin', { min: 0, max: 100000 }) * 60000;
    const rows = db.prepare("SELECT * FROM payments WHERE state='pending' AND external_ref IS NOT NULL AND created_at<=?").all(now() - olderMs);
    const summary = { checked: rows.length, confirmed: 0, failed: 0, expired: 0, unchanged: 0 };
    for (const p of rows) {
      let s;
      try {
        s = await providers.payment.fetchStatus(p.external_ref);
      } catch {
        summary.unchanged++;
        continue;
      }
      if (s.state === 'confirmed') {
        const r = applyPaymentEvent({ eventId: `recon:${p.external_ref}:confirmed`, type: 'payment.confirmed', externalRef: p.external_ref, amount: s.amount ?? null, currency: s.currency ?? null });
        if (r.outcome === 'confirmed') summary.confirmed++; else summary.unchanged++;
      } else if (s.state === 'failed') {
        applyPaymentEvent({ eventId: `recon:${p.external_ref}:failed`, type: 'payment.failed', externalRef: p.external_ref });
        summary.failed++;
      } else if (now() - p.created_at > 24 * 3600000) {
        db.prepare("UPDATE payments SET state='expired', updated_at=? WHERE id=? AND state='pending'").run(now(), p.id);
        summary.expired++;
      } else summary.unchanged++;
    }
    audit(app, ctx.user, 'payment.reconcile', null, summary);
    return summary;
  });
}
