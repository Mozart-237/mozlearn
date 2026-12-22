import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { getSetting, setSetting } from '../../db/settings';
import { buildUtm, parseBaseUrl, type Channel } from './logic';

export const BASE_URL_KEY = 'j2_growth_base_url';
export async function requireUser(db: SQLiteDatabase): Promise<string> {
  const u = await getSetting(db, 'current_user_id');
  if (!u) throw new Error('no_user');
  return u;
}
export async function getBaseUrl(db: SQLiteDatabase): Promise<string | null> { return (await getSetting(db, BASE_URL_KEY)) || null; }
/** Charge la configuration propriétaire (data/config/growth.example.json). Adresse non https ignorée. */
export async function loadGrowthConfig(db: SQLiteDatabase, json: unknown): Promise<boolean> {
  const u = parseBaseUrl(json);
  await setSetting(db, BASE_URL_KEY, u ?? '');
  return u != null;
}
export type CampaignRow = { id: string; name: string; source: string; medium: string; campaign: string; archived: boolean; shares: number };
export async function createCampaign(db: SQLiteDatabase, userId: string, name: string, source: string, medium: string, now = Date.now()): Promise<{ ok: boolean; id?: string }> {
  const utm = buildUtm({ source, medium, campaign: name });
  if (!utm || !name.trim()) return { ok: false };
  const id = newId('jc');
  await db.runAsync('INSERT INTO j2_campaigns (id, user_id, name, source, medium, campaign, archived, created_at) VALUES (?,?,?,?,?,?,0,?)', [id, userId, name.trim().slice(0, 60), utm.source, utm.medium, utm.campaign, now]);
  return { ok: true, id };
}
export async function listCampaigns(db: SQLiteDatabase, userId: string): Promise<CampaignRow[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; source: string; medium: string; campaign: string; archived: number; shares: number }>(
    `SELECT c.id, c.name, c.source, c.medium, c.campaign, c.archived, (SELECT COUNT(*) FROM j2_share_log s WHERE s.campaign_id = c.id AND s.outcome <> 'dismissed') AS shares
     FROM j2_campaigns c WHERE c.user_id = ? ORDER BY c.created_at DESC`, [userId]);
  return rows.map((r) => ({ id: r.id, name: r.name, source: r.source, medium: r.medium, campaign: r.campaign, archived: r.archived === 1, shares: r.shares }));
}
export async function archiveCampaign(db: SQLiteDatabase, userId: string, id: string, on: boolean): Promise<void> {
  await db.runAsync('UPDATE j2_campaigns SET archived = ? WHERE id = ? AND user_id = ?', [on ? 1 : 0, id, userId]);
}
export async function logShare(db: SQLiteDatabase, userId: string, channel: Channel, campaignId: string | null, outcome: 'opened' | 'shared' | 'dismissed', now = Date.now()): Promise<void> {
  await db.runAsync('INSERT INTO j2_share_log (id, user_id, campaign_id, channel, outcome, created_at) VALUES (?,?,?,?,?,?)', [newId('jsl'), userId, campaignId, channel, outcome, now]);
}
/** Seul compteur affiché : partages lancés depuis CET appareil. Aucune conversion ni audience n'est connue sans serveur. */
export async function localShareCount(db: SQLiteDatabase, userId: string): Promise<number> {
  return (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM j2_share_log WHERE user_id = ? AND outcome <> 'dismissed'", [userId]))?.n ?? 0;
}
