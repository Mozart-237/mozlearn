import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { requireUser } from '../analytics/repository';

/** Finalités gérées par le lot f. Aucune n'est acceptée par défaut. */
export const PURPOSES = ['usage_analytics', 'aggregated_impact'] as const;
export type Purpose = (typeof PURPOSES)[number];
export type ConsentState = 'granted' | 'withdrawn' | 'never';
export type ConsentRow = { id: string; purpose: string; granted: boolean; createdAt: number };

/** État courant = dernière ligne du registre pour la finalité (le registre est en ajout seul). */
export function currentState(rows: ConsentRow[], purpose: Purpose): ConsentState {
  const last = rows.filter((r) => r.purpose === purpose).sort((a, b) => b.createdAt - a.createdAt)[0];
  return !last ? 'never' : last.granted ? 'granted' : 'withdrawn';
}

export async function listConsents(db: SQLiteDatabase): Promise<ConsentRow[]> {
  const userId = await requireUser(db);
  const rows = await db.getAllAsync<{ id: string; purpose: string; granted: number; created_at: number }>('SELECT id, purpose, granted, created_at FROM f_consents WHERE user_id = ? ORDER BY created_at DESC, rowid DESC', [userId]);
  return rows.map((r) => ({ id: r.id, purpose: r.purpose, granted: r.granted === 1, createdAt: r.created_at }));
}
export async function hasConsent(db: SQLiteDatabase, purpose: Purpose): Promise<boolean> {
  const userId = await requireUser(db);
  const r = await db.getFirstAsync<{ granted: number }>('SELECT granted FROM f_consents WHERE user_id = ? AND purpose = ? ORDER BY created_at DESC, rowid DESC LIMIT 1', [userId, purpose]);
  return r?.granted === 1;
}
export async function setConsent(db: SQLiteDatabase, purpose: Purpose, granted: boolean, now = Date.now()): Promise<void> {
  const userId = await requireUser(db);
  if ((await hasConsent(db, purpose)) === granted) return;
  await db.runAsync('INSERT INTO f_consents (id, user_id, purpose, granted, created_at) VALUES (?,?,?,?,?)', [newId('fco'), userId, purpose, granted ? 1 : 0, now]);
  if (!granted && purpose === 'usage_analytics') await db.runAsync('DELETE FROM f_events WHERE user_id = ? AND sent_at IS NULL', [userId]); // retrait = file locale vidée
}
