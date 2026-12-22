// Paramètres configurables de l'IA (stockés dans app_settings). Les valeurs par défaut ci-dessous sont des PARAMÈTRES
// MODIFIABLES de démonstration, pas des limites d'offre officielles : l'offre réelle est définie côté serveur / paiements.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../../db/settings';
import { getPlan } from '../entitlements/api';

export type AiConfig = {
  freeChatPerDay: number | null;      // null = illimité
  premiumChatPerDay: number | null;
  cacheTtlDays: number;
  cacheMax: number;
  minAnswersForPrediction: number;
  windowDays: number;
};
export const AI_DEFAULTS: AiConfig = { freeChatPerDay: 5, premiumChatPerDay: 50, cacheTtlDays: 7, cacheMax: 200, minAnswersForPrediction: 20, windowDays: 28 };
export const QUOTA_FEATURE = 'ai_chat';

const KEY = 'e:config';
export async function loadAiConfig(db: SQLiteDatabase): Promise<AiConfig> {
  try {
    const raw = await getSetting(db, KEY);
    const o = raw ? (JSON.parse(raw) as Partial<AiConfig>) : {};
    return sanitizeConfig({ ...AI_DEFAULTS, ...o });
  } catch { return { ...AI_DEFAULTS }; }
}
export async function saveAiConfig(db: SQLiteDatabase, patch: Partial<AiConfig>): Promise<AiConfig> {
  const next = sanitizeConfig({ ...(await loadAiConfig(db)), ...patch });
  await setSetting(db, KEY, JSON.stringify(next));
  return next;
}
const lim = (v: unknown, d: number | null): number | null => (v === null ? null : typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
const pos = (v: unknown, d: number, max: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= 1 ? Math.min(max, Math.floor(v)) : d);
export function sanitizeConfig(c: AiConfig): AiConfig {
  return {
    freeChatPerDay: lim(c.freeChatPerDay, AI_DEFAULTS.freeChatPerDay),
    premiumChatPerDay: lim(c.premiumChatPerDay, AI_DEFAULTS.premiumChatPerDay),
    cacheTtlDays: pos(c.cacheTtlDays, AI_DEFAULTS.cacheTtlDays, 365),
    cacheMax: pos(c.cacheMax, AI_DEFAULTS.cacheMax, 5000),
    minAnswersForPrediction: pos(c.minAnswersForPrediction, AI_DEFAULTS.minAnswersForPrediction, 1000),
    windowDays: pos(c.windowDays, AI_DEFAULTS.windowDays, 365),
  };
}
export async function chatLimit(db: SQLiteDatabase, userId: string | null, now = Date.now()): Promise<{ plan: 'free' | 'premium'; limit: number | null }> {
  const cfg = await loadAiConfig(db);
  const plan = await getPlan(db, userId, now);
  return { plan, limit: plan === 'premium' ? cfg.premiumChatPerDay : cfg.freeChatPerDay };
}
