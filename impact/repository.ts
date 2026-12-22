import type { SQLiteDatabase } from 'expo-sqlite';
import type { Messages } from '../../i18n';
import { newId } from '../../db/helpers';
import { requireUser } from '../analytics/repository';
import { PURPOSES, currentState, listConsents } from './consents';

export const DECISION_CATEGORIES = ['data', 'algorithm', 'content', 'privacy', 'other'] as const;
export type DecisionCategory = (typeof DECISION_CATEGORIES)[number];
export type Decision = { id: string; category: DecisionCategory; title: string; rationale: string; createdAt: number };

/** Journal de décisions : ajout seul (aucune modification ni suppression côté écran). */
export async function addDecision(db: SQLiteDatabase, d: { category: DecisionCategory; title: string; rationale: string }, now = Date.now()): Promise<boolean> {
  const userId = await requireUser(db);
  if (d.title.trim().length < 3) return false;
  await db.runAsync('INSERT INTO f_decisions (id, user_id, category, title, rationale, created_at) VALUES (?,?,?,?,?,?)', [newId('fdc'), userId, d.category, d.title.trim(), d.rationale.trim(), now]);
  return true;
}
export async function listDecisions(db: SQLiteDatabase): Promise<Decision[]> {
  const userId = await requireUser(db);
  const rows = await db.getAllAsync<{ id: string; category: DecisionCategory; title: string; rationale: string; created_at: number }>('SELECT id, category, title, rationale, created_at FROM f_decisions WHERE user_id = ? ORDER BY created_at DESC, rowid DESC', [userId]);
  return rows.map((r) => ({ id: r.id, category: r.category, title: r.title, rationale: r.rationale, createdAt: r.created_at }));
}

/** Données collectées : toutes restent sur l'appareil ; seules les lignes f_events « envoyées » ont quitté l'appareil. */
export const INVENTORY: { key: 'study' | 'goals' | 'flash' | 'ai' | 'usage'; sql: string }[] = [
  { key: 'study', sql: 'SELECT COUNT(*) n FROM attempts WHERE user_id = ?' },
  { key: 'flash', sql: 'SELECT COUNT(*) n FROM flashcard_reviews WHERE user_id = ?' },
  { key: 'goals', sql: 'SELECT COUNT(*) n FROM f_goals WHERE user_id = ?' },
  { key: 'ai', sql: 'SELECT COUNT(*) n FROM ai_conversations WHERE user_id = ?' },
  { key: 'usage', sql: 'SELECT COUNT(*) n FROM f_events WHERE user_id = ?' },
];
export type InventoryRow = { key: (typeof INVENTORY)[number]['key']; count: number };
export async function loadInventory(db: SQLiteDatabase): Promise<InventoryRow[]> {
  const userId = await requireUser(db);
  const out: InventoryRow[] = [];
  for (const i of INVENTORY) {
    const r = await db.getFirstAsync<{ n: number }>(i.sql, [userId]).catch(() => null);
    out.push({ key: i.key, count: r?.n ?? 0 });
  }
  return out;
}

export type ImpactIndicators = { answers: number; mocks: number; goalsDone: number; reports: number };
/** Seuls indicateurs calculables sans serveur : ceux de la personne. Les autres sont « Non communiqué ». */
export async function loadIndicators(db: SQLiteDatabase): Promise<ImpactIndicators> {
  const userId = await requireUser(db);
  const one = async (sql: string) => (await db.getFirstAsync<{ n: number }>(sql, [userId]).catch(() => null))?.n ?? 0;
  return {
    answers: await one('SELECT COUNT(*) n FROM attempt_answers aa JOIN attempts t ON t.id = aa.attempt_id WHERE t.user_id = ? AND aa.is_correct IS NOT NULL'),
    mocks: await one("SELECT COUNT(*) n FROM d1_mock_sessions WHERE user_id = ? AND status = 'submitted'"),
    goalsDone: await one("SELECT COUNT(*) n FROM f_goals WHERE user_id = ? AND status = 'done'"),
    reports: await one('SELECT COUNT(*) n FROM f_reports WHERE user_id = ?'),
  };
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
export function invLabel(c: Messages['wp_f'], k: InventoryRow['key']): string {
  return { study: c.invStudy, flash: c.invFlash, goals: c.invGoals, ai: c.invAi, usage: c.invUsage }[k];
}
/** Rapport de transparence local : texte construit uniquement de l'état réel de l'appareil. */
export async function buildTransparency(db: SQLiteDatabase, c: Messages['wp_f'], now = Date.now()): Promise<string[]> {
  const userId = await requireUser(db);
  const [inv, consents] = await Promise.all([loadInventory(db), listConsents(db)]);
  const sent = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM f_events WHERE user_id = ? AND sent_at IS NOT NULL', [userId]))?.n ?? 0;
  const simulated = (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) n FROM f_events WHERE user_id = ? AND transport = 'mock'", [userId]))?.n ?? 0;
  const st = (p: (typeof PURPOSES)[number]) => ({ granted: c.cnGranted, withdrawn: c.cnWithdrawn, never: c.cnNever })[currentState(consents, p)];
  return [
    fill(c.tpDate, { d: new Date(now).toISOString().slice(0, 10) }),
    ...inv.map((r) => fill(c.iInvLine, { label: invLabel(c, r.key), n: r.count })),
    fill(c.tpSent, { n: sent, sim: simulated }),
    fill(c.tpConsent, { a: st('usage_analytics'), b: st('aggregated_impact') }),
    c.tpNoSale,
  ];
}
