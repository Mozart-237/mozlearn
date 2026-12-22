// Synchronisation différée (sync/types.ts, sync/conflicts.ts) : push idempotent par opId, pull par curseur.
import { ApiError, str, obj, arr, oneOf, int, parse, json } from '../util.mjs';
import { tx } from '../db.mjs';

// Stratégies connues (miroir de sync/conflicts.ts + db/modules/*) ; défaut last_write_wins
const MERGE = new Set(['lesson_progress', 'user_streaks', 'c1_card_state', 'c2_method_done', 'c3_pomodoro']);
const SERVER_WINS = new Set(['attempts', 'attempt_answers', 'xp_events', 'question_reports', 'g1_post', 'g1_report', 'g1_dm', 'g2_booking', 'g2_review', 'g2_message',
  'g2_mentorship', 'i_payment', 'g3_class', 'g3_assignment', 'b1_reports', 'd1_question_quality', 'd2_rubrics', 'd2_review_requests', 'e_ai_reports']);
// Écrits UNIQUEMENT par le serveur : un téléphone ne peut jamais fabriquer un droit d'accès, un reçu, un consentement parental
const SERVER_ONLY = new Set(['entitlements', 'i_receipt', 'i_refund', 'i_promo', 'a1_guardian_consents', 'a1_institutions', 'a1_referral', 'g3_link', 'g3_membership', 'g3_sso']);
const MAX_FIELDS = ['percent', 'last_position_sec', 'best'];

export const strategyOf = (e) => (SERVER_ONLY.has(e) ? 'server_only' : SERVER_WINS.has(e) ? 'server_wins' : MERGE.has(e) ? 'merge_progress' : 'last_write_wins');
const stamp = (r) => (typeof (r?.updated_at ?? r?.last_reviewed_at ?? r?.last_seen_at) === 'number' ? (r.updated_at ?? r.last_reviewed_at ?? r.last_seen_at) : 0);

export function mergeProgress(a, b) {
  const out = { ...(stamp(a) > stamp(b) ? a : b) };
  for (const f of MAX_FIELDS) if (typeof a[f] === 'number' && typeof b[f] === 'number') out[f] = Math.max(a[f], b[f]);
  if (a.status === 'completed' || b.status === 'completed') out.status = 'completed';
  return out;
}

export function register(app) {
  const { db, now } = app;

  function applyOp(userId, op) {
    const entity = str(op.entity, 'entity', { max: 60, re: /^[a-z][a-z0-9_]*$/ });
    const entityId = str(op.entityId, 'entityId', { max: 120 });
    oneOf(op.op, 'op', ['upsert', 'delete']);
    const strategy = strategyOf(entity);
    if (strategy === 'server_only') return { opId: op.opId, status: 'rejected', reason: 'server_owned' };
    let payload = null;
    if (op.op === 'upsert') {
      payload = obj(op.payload, 'payload');
      if (json(payload).length > 65536) return { opId: op.opId, status: 'rejected', reason: 'too_large' };
    }
    const existing = db.prepare('SELECT * FROM sync_records WHERE user_id=? AND entity=? AND entity_id=?').get(userId, entity, entityId);
    const serverRec = existing && existing.op === 'upsert' ? parse(existing.record, {}) : null;
    const put = (opType, rec) =>
      db.prepare('INSERT OR REPLACE INTO sync_records(user_id,entity,entity_id,op,record,server_time) VALUES(?,?,?,?,?,?)').run(userId, entity, entityId, opType, rec == null ? null : json(rec), now());
    if (!existing || !serverRec) {
      put(op.op, payload);
      return { opId: op.opId, status: 'ok' };
    }
    if (strategy === 'server_wins') return { opId: op.opId, status: 'conflict', serverRecord: serverRec };
    if (op.op === 'delete') {
      if (stamp(serverRec) > (typeof op.clientTime === 'number' ? op.clientTime : 0)) return { opId: op.opId, status: 'conflict', serverRecord: serverRec };
      put('delete', null);
      return { opId: op.opId, status: 'ok' };
    }
    if (strategy === 'merge_progress') {
      put('upsert', mergeProgress(payload, serverRec)); // la progression ne recule jamais
      return { opId: op.opId, status: 'ok' };
    }
    if (stamp(serverRec) > stamp(payload)) return { opId: op.opId, status: 'conflict', serverRecord: serverRec };
    put('upsert', payload);
    return { opId: op.opId, status: 'ok' };
  }

  app.route('POST', '/v1/sync/push', { maxBody: 4_000_000 }, (ctx) => {
    const ops = arr(ctx.body.ops, 'ops', { max: 100 });
    const results = [];
    for (const raw of ops) {
      const o = obj(raw, 'op');
      const opId = str(o.opId, 'opId', { max: 80 });
      const prior = db.prepare('SELECT result FROM sync_ops WHERE user_id=? AND op_id=?').get(ctx.user.id, opId);
      if (prior) {
        results.push(JSON.parse(prior.result)); // rejeu : même réponse, aucun effet de bord
        continue;
      }
      const res = tx(db, () => {
        let r;
        try {
          r = applyOp(ctx.user.id, { ...o, opId });
        } catch (e) {
          if (!(e instanceof ApiError)) throw e;
          r = { opId, status: 'rejected', reason: `invalid:${e.detail ?? e.code}` };
        }
        db.prepare('INSERT INTO sync_ops(user_id,op_id,result,ts) VALUES(?,?,?,?)').run(ctx.user.id, opId, json(r), now());
        return r;
      });
      results.push(res);
    }
    return { results };
  });

  app.route('GET', '/v1/sync/pull', (ctx) => {
    const cursor = ctx.query.cursor ? int(Number(ctx.query.cursor), 'cursor', { min: 0 }) : 0;
    const limit = Math.min(Math.max(parseInt(ctx.query.limit ?? '200', 10) || 200, 1), 500);
    const rows = db.prepare('SELECT * FROM sync_records WHERE user_id=? AND seq>? ORDER BY seq LIMIT ?').all(ctx.user.id, cursor, limit + 1);
    const hasMore = rows.length > limit;
    const slice = rows.slice(0, limit);
    return {
      changes: slice.map((r) => ({ entity: r.entity, entityId: r.entity_id, op: r.op, record: parse(r.record), serverTime: r.server_time })),
      nextCursor: String(slice.length ? slice[slice.length - 1].seq : cursor),
      hasMore,
    };
  });
}
