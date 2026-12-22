// Contrat serveur de la communauté (docs/api/g1.md). Le serveur n'existe pas : le Mock est une SIMULATION libellée ;
// il n'accepte rien (les envois restent « en attente ») et ne renvoie aucun message, aucune personne, aucun groupe.
import type { SQLiteDatabase } from 'expo-sqlite';
import { apiFetch, isBackendConfigured } from '../../integrations/http';

export type OutPost = { id: string; kind: string; group: string | null; parent: string | null; author: string; title: string | null; body: string };
export type RemotePost = { id: string; kind: 'post' | 'question' | 'answer'; group: string | null; parent: string | null; author: string; title: string | null; body: string; at: number };
export type PushResult = { simulated: boolean; accepted: string[]; rejected: string[] };

export interface CommunityTransport {
  readonly simulated: boolean;
  pushPosts(items: OutPost[]): Promise<PushResult>;
  pushReports(items: { id: string; kind: string; target: string; reason: string; note: string | null }[]): Promise<PushResult>;
  fetchFeed(groupId: string | null, since: number): Promise<{ simulated: boolean; posts: RemotePost[] }>;
}

export class MockCommunityTransport implements CommunityTransport {
  readonly simulated = true;
  async pushPosts(): Promise<PushResult> { return { simulated: true, accepted: [], rejected: [] }; }
  async pushReports(): Promise<PushResult> { return { simulated: true, accepted: [], rejected: [] }; }
  async fetchFeed(): Promise<{ simulated: boolean; posts: RemotePost[] }> { return { simulated: true, posts: [] }; }
}

export class HttpCommunityTransport implements CommunityTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  pushPosts(items: OutPost[]) { return apiFetch<PushResult>('/community/posts', { body: { items }, token: this.token }); }
  pushReports(items: { id: string; kind: string; target: string; reason: string; note: string | null }[]) { return apiFetch<PushResult>('/community/reports', { body: { items }, token: this.token }); }
  fetchFeed(groupId: string | null, since: number) { return apiFetch<{ simulated: boolean; posts: RemotePost[] }>(`/community/feed?since=${since}${groupId ? `&group=${encodeURIComponent(groupId)}` : ''}`, { token: this.token }); }
}

export function createCommunityTransport(token?: string): CommunityTransport {
  return isBackendConfigured() ? new HttpCommunityTransport(token) : new MockCommunityTransport();
}

/** Envoie les publications et signalements « en attente ». Avec la simulation, rien n'est marqué envoyé. */
export async function flushCommunity(db: SQLiteDatabase, userId: string, tr: CommunityTransport): Promise<{ sent: number; pending: number; simulated: boolean }> {
  const posts = await db.getAllAsync<{ id: string; kind: string; group_id: string | null; parent_id: string | null; author_pseudonym: string; title: string | null; body: string }>(
    "SELECT id, kind, group_id, parent_id, author_pseudonym, title, body FROM g1_posts WHERE owner_user_id = ? AND mine = 1 AND status = 'queued' ORDER BY created_at", [userId]);
  const reports = await db.getAllAsync<{ id: string; target_kind: string; target_id: string; reason: string; note: string | null }>("SELECT id, target_kind, target_id, reason, note FROM g1_reports WHERE user_id = ? AND status = 'queued'", [userId]);
  let sent = 0; let simulated = tr.simulated;
  try {
    if (posts.length) {
      const r = await tr.pushPosts(posts.map((p) => ({ id: p.id, kind: p.kind, group: p.group_id, parent: p.parent_id, author: p.author_pseudonym, title: p.title, body: p.body })));
      simulated = simulated || r.simulated;
      if (!r.simulated) for (const id of r.accepted) { await db.runAsync("UPDATE g1_posts SET status = 'sent' WHERE id = ? AND owner_user_id = ?", [id, userId]); sent += 1; }
    }
    if (reports.length) {
      const r = await tr.pushReports(reports.map((x) => ({ id: x.id, kind: x.target_kind, target: x.target_id, reason: x.reason, note: x.note })));
      if (!r.simulated) for (const id of r.accepted) { await db.runAsync("UPDATE g1_reports SET status = 'sent' WHERE id = ? AND user_id = ?", [id, userId]); sent += 1; }
    }
  } catch { /* hors ligne ou serveur indisponible : tout reste en attente */ }
  const left = await db.getFirstAsync<{ n: number }>("SELECT (SELECT COUNT(*) FROM g1_posts WHERE owner_user_id = ?1 AND mine = 1 AND status = 'queued') + (SELECT COUNT(*) FROM g1_reports WHERE user_id = ?1 AND status = 'queued') AS n", [userId]);
  return { sent, pending: left?.n ?? 0, simulated };
}

/** Met en cache le fil reçu du serveur (déjà modéré côté serveur) ; les envois locaux ne sont jamais écrasés (INSERT OR IGNORE). */
export async function cacheFeed(db: SQLiteDatabase, userId: string, posts: RemotePost[]): Promise<number> {
  let n = 0;
  for (const p of posts) {
    const r = await db.runAsync(
      `INSERT OR IGNORE INTO g1_posts (id, owner_user_id, group_id, parent_id, kind, author_pseudonym, mine, title, body, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, 'sent', ?, ?)`, [p.id, userId, p.group, p.parent, p.kind, p.author, p.title, p.body, p.at, p.at]);
    n += r.changes;
  }
  return n;
}
