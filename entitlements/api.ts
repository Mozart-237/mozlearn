// Droits d'accès (gratuit / premium) et quotas. Point d'entrée UNIQUE pour savoir si une fonction est permise.
// Le lot « paiements » (I) enrichit ce fichier ; les autres lots n'appellent que ces fonctions.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../../db/settings';

export type PlanCode = 'free' | 'premium';

export async function getPlan(db: SQLiteDatabase, userId: string | null, now = Date.now()): Promise<PlanCode> {
  if (!userId) return 'free';
  const row = await db.getFirstAsync<{ plan_code: string; valid_until: number | null }>(
    `SELECT plan_code, valid_until FROM entitlements
      WHERE user_id = ? AND status = 'active' AND (valid_until IS NULL OR valid_until > ?)
      ORDER BY updated_at DESC LIMIT 1`,
    [userId, now],
  );
  return row?.plan_code === 'premium' ? 'premium' : 'free';
}

function dayKey(feature: string, now: number): string {
  return `quota:${feature}:${new Date(now).toISOString().slice(0, 10)}`;
}

/** Quota journalier restant. `limit` null = illimité. */
export async function quotaLeft(db: SQLiteDatabase, feature: string, limit: number | null, now = Date.now()): Promise<number> {
  if (limit === null) return Number.POSITIVE_INFINITY;
  const used = Number((await getSetting(db, dayKey(feature, now))) ?? 0);
  return Math.max(0, limit - used);
}

/** Consomme une unité ; renvoie false si le quota est épuisé (rien n'est consommé). */
export async function consumeQuota(db: SQLiteDatabase, feature: string, limit: number | null, now = Date.now()): Promise<boolean> {
  if (limit === null) return true;
  const key = dayKey(feature, now);
  const used = Number((await getSetting(db, key)) ?? 0);
  if (used >= limit) return false;
  await setSetting(db, key, String(used + 1));
  return true;
}

// ---------- Ajouts du lot i (rétrocompatibles) ----------
export type EntitlementInfo = { plan: PlanCode; validUntil: number | null; source: string | null; demo: boolean };

/** Détail du droit actif (échéance, origine). `demo` = accordé en mode démo, jamais par un vrai paiement. */
export async function getEntitlementInfo(db: SQLiteDatabase, userId: string | null, now = Date.now()): Promise<EntitlementInfo> {
  if (!userId) return { plan: 'free', validUntil: null, source: null, demo: false };
  const row = await db.getFirstAsync<{ plan_code: string; valid_until: number | null; source: string | null }>(
    `SELECT plan_code, valid_until, source FROM entitlements
      WHERE user_id = ? AND status = 'active' AND (valid_until IS NULL OR valid_until > ?)
      ORDER BY updated_at DESC LIMIT 1`,
    [userId, now],
  );
  if (!row || row.plan_code !== 'premium') return { plan: 'free', validUntil: null, source: null, demo: false };
  return { plan: 'premium', validUntil: row.valid_until, source: row.source, demo: row.source === 'demo' };
}

/** Passe en « expired » les droits dont l'échéance est dépassée. Renvoie le nombre de droits modifiés. */
export async function expireEntitlements(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<number> {
  const r = await db.runAsync(
    `UPDATE entitlements SET status = 'expired', updated_at = ? WHERE user_id = ? AND status = 'active' AND valid_until IS NOT NULL AND valid_until <= ?`,
    [now, userId, now],
  );
  return r.changes;
}
