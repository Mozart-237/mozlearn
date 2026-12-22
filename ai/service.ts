// Orchestration d'une question à l'assistant : filtre d'entrée -> cache -> quota -> serveur (sinon repli local)
// -> filtre de sortie -> enregistrement (message, sources, avis « généré par IA ») -> journal d'audit.
import type { SQLiteDatabase } from 'expo-sqlite';
import { ApiError } from '../../integrations/http';
import { consumeQuota, quotaLeft } from '../entitlements/api';
import { guardianStatusOf, loadExtra } from '../identity/repository';
import { isMinor, minorPolicy } from '../identity/account';
import { AI_DEFAULTS, QUOTA_FEATURE, chatLimit, loadAiConfig } from './config';
import { cacheKey, checkInput, checkOutput, type RefusalCode } from './guard';
import { addMessage, audit, cacheGet, cachePut, requireUser, startConversation, listMessages } from './repository';
import type { AiNotice, AiRequest, AiResponse, AiTransport, AssistLevel, AssistMode } from './transport';

export type AskInput = {
  query: string; lang: AiRequest['lang']; mode: AssistMode; level: AssistLevel;
  conversationId?: string | null; context?: { kind: string; id: string } | null;
  /** libellés des refus (affichés dans la conversation) */
  refusalText: Record<RefusalCode, string>;
};
export type AskResult = {
  conversationId: string; userMessageId: string; assistantMessageId: string;
  refusal: RefusalCode | null; response: AiResponse | null; notices: AiNotice[];
};

export async function userIsMinorStrict(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<{ strict: boolean; aiAllowed: boolean }> {
  const extra = await loadExtra(db, userId).catch(() => null);
  const year = extra?.birthYear ?? null;
  const minor = isMinor(year, new Date(now).getFullYear());
  const policy = minorPolicy(minor, minor ? await guardianStatusOf(db, userId).catch(() => 'none' as const) : 'verified');
  // Âge inconnu : filtre le plus protecteur par défaut (règle d'or 5), sans bloquer l'assistant.
  return { strict: minor || year === null, aiAllowed: policy.aiAssistant };
}

export async function askAssistant(db: SQLiteDatabase, remote: AiTransport | null, local: AiTransport, input: AskInput, now = Date.now()): Promise<AskResult> {
  const userId = await requireUser(db);
  const cfg = await loadAiConfig(db).catch(() => AI_DEFAULTS);
  const { strict, aiAllowed } = await userIsMinorStrict(db, userId, now);
  const conversationId = input.conversationId ?? (await startConversation(db, userId, input.query.trim().slice(0, 60) || '…', input.context ?? null, now));
  const check = checkInput(input.query, { strictMinor: strict });

  const userMessageId = await addMessage(db, conversationId, 'user', check.text || input.query.trim().slice(0, 200), null, now);
  const refuse = async (code: RefusalCode, event: 'input_refused' | 'output_blocked' | 'quota_exhausted', detail: Record<string, unknown>) => {
    const id = await addMessage(db, conversationId, 'assistant', input.refusalText[code], { mode: 'refusal', aiGenerated: false, model: null, sources: [], notices: [], cached: false }, now);
    await audit(db, userId, event, { code, ...detail }, conversationId, now);
    return { conversationId, userMessageId, assistantMessageId: id, refusal: code, response: null, notices: [] } as AskResult;
  };
  if (!check.ok && check.refusal) return refuse(check.refusal, 'input_refused', { flags: check.flags });

  await audit(db, userId, 'question', { mode: input.mode, level: input.level, pii: check.flags.includes('pii'), chars: check.text.length }, conversationId, now);
  const history = (await listMessages(db, conversationId)).slice(-7, -1).map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
  const req: AiRequest = { query: check.text, lang: input.lang, mode: input.mode, level: input.level, context: input.context ?? null, history, minor: strict };

  let response: AiResponse | null = null;
  let cached = false;
  const extra: AiNotice[] = [];
  const key = cacheKey({ lang: input.lang, mode: input.mode, level: input.level, query: check.text, contextKey: input.context ? `${input.context.kind}:${input.context.id}` : '' });

  if (remote && remote.remote && aiAllowed) {
    const hit = await cacheGet(db, key, cfg.cacheTtlDays, now);
    if (hit) { response = hit; cached = true; await audit(db, userId, 'cache_hit', { key }, conversationId, now); }
    else {
      const { limit } = await chatLimit(db, userId, now);
      if (!(await consumeQuota(db, QUOTA_FEATURE, limit, now))) { extra.push('quota'); await audit(db, userId, 'quota_exhausted', { limit }, conversationId, now); }
      else {
        try {
          const r = await remote.ask(req);
          const out = checkOutput(r.text, r.sources, { strictMinor: strict });
          if (out.ok) { response = { ...r, text: out.text, aiGenerated: true }; await cachePut(db, key, response, cfg.cacheMax, now); }
          else { extra.push('output_blocked'); await audit(db, userId, 'output_blocked', { flags: out.flags }, conversationId, now); }
        } catch (e) {
          if (!(e instanceof ApiError)) throw e;
          extra.push('offline'); await audit(db, userId, 'offline_fallback', { code: e.code }, conversationId, now);
        }
      }
    }
  }
  if (!response) {
    response = await local.ask(req);
    await audit(db, userId, 'answer_local', { sources: response.sources.length }, conversationId, now);
  } else if (!cached) await audit(db, userId, 'answer_remote', { sources: response.sources.length, model: response.model }, conversationId, now);

  const notices = [...new Set<AiNotice>([...response.notices, ...extra, ...(cached ? (['cached'] as AiNotice[]) : [])])];
  const content = response.text || response.sources.map((s) => s.title).join('\n');
  const mode = response.aiGenerated ? 'remote' : 'local';
  const assistantMessageId = await addMessage(db, conversationId, 'assistant', content, { mode, aiGenerated: response.aiGenerated, model: response.model, sources: response.sources, notices, cached }, now);
  return { conversationId, userMessageId, assistantMessageId, refusal: null, response: { ...response, notices }, notices };
}

export async function remainingChats(db: SQLiteDatabase, now = Date.now()): Promise<{ left: number | null; limit: number | null; plan: 'free' | 'premium' }> {
  const userId = await requireUser(db);
  const { plan, limit } = await chatLimit(db, userId, now);
  const left = await quotaLeft(db, QUOTA_FEATURE, limit, now);
  return { left: Number.isFinite(left) ? left : null, limit, plan };
}
