// Analytique d'usage ANONYMISÉE, avec consentement explicite : file locale + contrat serveur AnalyticsTransport.
// Sans consentement : rien n'est enregistré, rien n'est envoyé. Le serveur ne reçoit ni identifiant de compte, ni texte libre.
import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { getSetting, setSetting } from '../../db/settings';
import { ApiError, apiFetch, isBackendConfigured } from '../../integrations/http';
import { hasConsent } from '../impact/consents';
import { requireUser } from './repository';

export const EVENT_NAMES = ['screen_view', 'feature_used', 'session_start', 'export_done', 'goal_created', 'report_generated'] as const;
export type EventName = (typeof EVENT_NAMES)[number];
export type EventProps = Record<string, string | number | boolean>;
export type OutEvent = { name: EventName; props: EventProps; hour: number };
export type AnalyticsBatch = { anonId: string; lang: string; events: OutEvent[] };

const HOUR = 3600000;
/** Nettoyage : clés [a-z_] ≤ 24, valeurs nombre/booléen ou court identifiant [a-z0-9_.-] ≤ 32 ; tout le reste est écarté. */
export function sanitizeProps(p: Record<string, unknown> | undefined): EventProps {
  const out: EventProps = {};
  for (const [k, v] of Object.entries(p ?? {})) {
    if (!/^[a-z_]{1,24}$/.test(k) || Object.keys(out).length >= 8) continue;
    if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) out[k] = v;
    else if (typeof v === 'string' && /^[a-z0-9_.-]{1,32}$/.test(v)) out[k] = v;
  }
  return out;
}
export const hourBucket = (ms: number) => Math.floor(ms / HOUR) * HOUR;

export interface AnalyticsTransport {
  readonly kind: 'mock' | 'http';
  send(batch: AnalyticsBatch): Promise<{ accepted: number }>;
}
/** Simulation : aucun serveur n'est contacté ; les lots reçus sont gardés en mémoire pour les tests. */
export class MockAnalyticsTransport implements AnalyticsTransport {
  readonly kind = 'mock' as const;
  received: AnalyticsBatch[] = [];
  async send(batch: AnalyticsBatch) { this.received.push(batch); return { accepted: batch.events.length }; }
}
export class HttpAnalyticsTransport implements AnalyticsTransport {
  readonly kind = 'http' as const;
  async send(batch: AnalyticsBatch) { return apiFetch<{ accepted: number }>('/v1/analytics/events', { method: 'POST', body: batch }); }
}
export const pickTransport = (): AnalyticsTransport => (isBackendConfigured() ? new HttpAnalyticsTransport() : new MockAnalyticsTransport());

export async function anonId(db: SQLiteDatabase): Promise<string> {
  const cur = await getSetting(db, 'f_anon_id');
  if (cur) return cur;
  const id = newId('anon');
  await setSetting(db, 'f_anon_id', id);
  return id;
}

/** Enregistre un événement dans la file locale — uniquement avec consentement. Renvoie false si ignoré. */
export async function track(db: SQLiteDatabase, name: EventName, props?: Record<string, unknown>, now = Date.now()): Promise<boolean> {
  if (!EVENT_NAMES.includes(name)) return false;
  let userId: string;
  try { userId = await requireUser(db); } catch { return false; }
  if (!(await hasConsent(db, 'usage_analytics'))) return false;
  await db.runAsync('INSERT INTO f_events (id, user_id, name, props, created_at) VALUES (?,?,?,?,?)', [newId('fev'), userId, name, JSON.stringify(sanitizeProps(props)), now]);
  return true;
}

export type QueueStats = { pending: number; sent: number };
export async function queueStats(db: SQLiteDatabase): Promise<QueueStats> {
  const userId = await requireUser(db);
  const r = await db.getFirstAsync<{ p: number | null; s: number | null }>('SELECT SUM(CASE WHEN sent_at IS NULL THEN 1 ELSE 0 END) p, SUM(CASE WHEN sent_at IS NOT NULL THEN 1 ELSE 0 END) s FROM f_events WHERE user_id = ?', [userId]);
  return { pending: r?.p ?? 0, sent: r?.s ?? 0 };
}
export async function recentEvents(db: SQLiteDatabase, limit = 15): Promise<{ id: string; name: string; props: string; createdAt: number; sent: boolean }[]> {
  const userId = await requireUser(db);
  const rows = await db.getAllAsync<{ id: string; name: string; props: string; created_at: number; sent_at: number | null }>('SELECT id, name, props, created_at, sent_at FROM f_events WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?', [userId, limit]);
  return rows.map((r) => ({ id: r.id, name: r.name, props: r.props, createdAt: r.created_at, sent: r.sent_at !== null }));
}
export async function clearQueue(db: SQLiteDatabase): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync('DELETE FROM f_events WHERE user_id = ?', [userId]);
}

export type FlushResult = { status: 'ok' | 'no_consent' | 'empty' | 'failed'; sent: number; transport: 'mock' | 'http' };
export async function flush(db: SQLiteDatabase, transport: AnalyticsTransport, lang: string, now = Date.now()): Promise<FlushResult> {
  const userId = await requireUser(db);
  if (!(await hasConsent(db, 'usage_analytics'))) return { status: 'no_consent', sent: 0, transport: transport.kind };
  const rows = await db.getAllAsync<{ id: string; name: string; props: string; created_at: number }>('SELECT id, name, props, created_at FROM f_events WHERE user_id = ? AND sent_at IS NULL ORDER BY created_at LIMIT 50', [userId]);
  if (rows.length === 0) return { status: 'empty', sent: 0, transport: transport.kind };
  const batch: AnalyticsBatch = { anonId: await anonId(db), lang, events: rows.map((r) => ({ name: r.name as EventName, props: JSON.parse(r.props) as EventProps, hour: hourBucket(r.created_at) })) };
  try { await transport.send(batch); } catch (e) { if (e instanceof ApiError || e instanceof Error) return { status: 'failed', sent: 0, transport: transport.kind }; throw e; }
  for (const r of rows) await db.runAsync('UPDATE f_events SET sent_at = ?, transport = ? WHERE id = ?', [now, transport.kind, r.id]);
  return { status: 'ok', sent: rows.length, transport: transport.kind };
}
