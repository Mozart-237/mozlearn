// IA : relais vers un AiProvider abstrait. Fournisseur par défaut = refus (aucune réponse inventée). Quotas, cache, journal sans contenu.
import { ApiError, str, oneOf, obj, arr, uid, sha256, optStr } from '../util.mjs';
import { dayOf, DAY } from '../util.mjs';
import { hasEntitlement } from './packs.mjs';

export function register(app) {
  const { db, cfg, now, providers } = app;
  const limitOf = (userId) => (hasEntitlement(db, userId, now()) ? cfg.aiPremiumQuota : cfg.aiDailyQuota);
  const usedToday = (userId) => db.prepare("SELECT COUNT(*) n FROM ai_log WHERE user_id=? AND day=? AND status='ok' AND cached=0").get(userId, dayOf(now())).n;
  const resetAt = () => (Math.floor(now() / DAY) + 1) * DAY;

  app.route('GET', '/v1/ai/quota', (ctx) => ({ used: usedToday(ctx.user.id), limit: limitOf(ctx.user.id), resetAt: resetAt() }));

  app.route('POST', '/v1/ai/chat', async (ctx) => {
    const b = obj(ctx.body);
    const lang = oneOf(b.lang ?? 'fr', 'lang', ['fr', 'en', 'ar', 'pt']);
    const messages = arr(b.messages, 'messages', { min: 1, max: 20 }).map((m, i) => {
      const o = obj(m, `messages[${i}]`);
      return { role: oneOf(o.role, 'role', ['user', 'assistant']), content: str(o.content, 'content', { max: 4000 }) };
    });
    if (messages[messages.length - 1].role !== 'user' || messages.reduce((s, m) => s + m.content.length, 0) > 16000) throw new ApiError(400, 'invalid', 'messages');
    const day = dayOf(now());
    const promptHash = sha256(JSON.stringify([lang, messages]));
    const log = (status, cached = 0, model = null) => db.prepare('INSERT INTO ai_log(user_id,day,prompt_hash,status,cached,model,ts) VALUES(?,?,?,?,?,?,?)').run(ctx.user.id, day, promptHash, status, cached, model, now());
    // Cache : uniquement les questions isolées (jamais un historique de conversation, pour ne rien croiser entre utilisateurs)
    const key = messages.length === 1 ? sha256(`${lang}|${messages[0].content.trim().toLowerCase().replace(/\s+/g, ' ')}`) : null;
    if (key) {
      const hit = db.prepare('SELECT * FROM ai_cache WHERE key=?').get(key);
      if (hit) {
        db.prepare('UPDATE ai_cache SET hits=hits+1 WHERE key=?').run(key);
        log('ok', 1, hit.model);
        return { text: hit.answer, model: hit.model, cached: true };
      }
    }
    const limit = limitOf(ctx.user.id);
    if (usedToday(ctx.user.id) >= limit) throw new ApiError(429, 'quota_exceeded', { limit, resetAt: resetAt() });
    let out;
    try {
      out = await providers.ai.complete({ messages, lang, userId: ctx.user.id });
    } catch {
      log('unavailable');
      throw new ApiError(503, 'ai_unavailable');
    }
    if (typeof out?.text !== 'string' || !out.text) {
      log('unavailable');
      throw new ApiError(503, 'ai_unavailable');
    }
    log('ok', 0, out.model ?? null);
    if (key) db.prepare('INSERT OR REPLACE INTO ai_cache(key,answer,model,created_at) VALUES(?,?,?,?)').run(key, out.text, out.model ?? null, now());
    return { text: out.text, model: out.model ?? null, sources: out.sources ?? [], cached: false, reviewed: false }; // une réponse IA est toujours « non relue »
  });

  app.route('POST', '/v1/ai/reports', (ctx) => {
    const id = uid('air_');
    db.prepare('INSERT INTO ai_reports(id,user_id,reason,note,created_at) VALUES(?,?,?,?,?)').run(id, ctx.user.id, oneOf(ctx.body.reason, 'reason', ['wrong', 'harmful', 'offtopic', 'other']), optStr(ctx.body.note, 'note', { max: 500 }), now());
    return { id };
  });
}
