import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { enqueueChange } from '../../sync/queue';
import { requireUser } from '../analytics/repository';
import { isMinor } from '../identity/account';
import { guardianStatusOf, loadExtra } from '../identity/repository';
import {
  MAX_TITLE, RULES_VERSION, canDirectMessage, checkContent, checkPseudonym, rateCheck,
  type ContentFlag, type GuardianState, type LimitedAction, type PeerKind,
} from './safety';

export { requireUser };
export type Profile = { pseudonym: string; rulesAccepted: boolean };
export type SafetyState = { minor: boolean; guardian: GuardianState };
export type Denied = { ok: false; reason: 'no_pseudonym' | 'no_rules' | 'rate_limited' | 'content' | 'minor_dm' | 'minor_guardian' | 'invalid'; flags?: ContentFlag[]; waitMs?: number };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export async function safetyState(db: SQLiteDatabase, userId: string, now: number = Date.now()): Promise<SafetyState> {
  const extra = await loadExtra(db, userId);
  return { minor: isMinor(extra.birthYear, new Date(now).getUTCFullYear()), guardian: await guardianStatusOf(db, userId) };
}

export async function getProfile(db: SQLiteDatabase, userId: string): Promise<Profile | null> {
  const r = await db.getFirstAsync<{ pseudonym: string; rules_version: number | null }>('SELECT pseudonym, rules_version FROM g1_profile WHERE user_id = ?', [userId]);
  return r ? { pseudonym: r.pseudonym, rulesAccepted: r.rules_version === RULES_VERSION } : null;
}

export async function savePseudonym(db: SQLiteDatabase, userId: string, input: string, now: number = Date.now()): Promise<{ ok: true; value: string } | { ok: false; reason: string }> {
  const real = await db.getFirstAsync<{ display_name: string }>('SELECT display_name FROM users WHERE id = ?', [userId]);
  const c = checkPseudonym(input, real?.display_name);
  if (!c.ok) return c;
  await db.runAsync(
    `INSERT INTO g1_profile (user_id, pseudonym, created_at, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET pseudonym = excluded.pseudonym, updated_at = excluded.updated_at`, [userId, c.value, now, now]);
  return c;
}

export async function acceptRules(db: SQLiteDatabase, userId: string, now: number = Date.now()): Promise<boolean> {
  const r = await db.runAsync('UPDATE g1_profile SET rules_version = ?, rules_accepted_at = ?, updated_at = ? WHERE user_id = ?', [RULES_VERSION, now, now, userId]);
  return r.changes > 0;
}

async function limited(db: SQLiteDatabase, userId: string, action: LimitedAction, now: number): Promise<number> {
  const rows = await db.getAllAsync<{ at: number }>('SELECT at FROM g1_actions WHERE user_id = ? AND action = ? AND at > ?', [userId, action, now - 3_600_000]);
  return rateCheck(action, rows.map((r) => r.at), now);
}
export const recordAction = (db: SQLiteDatabase, userId: string, action: LimitedAction, now: number) =>
  db.runAsync('INSERT INTO g1_actions (user_id, action, at) VALUES (?, ?, ?)', [userId, action, now]).then(() => undefined);
export const rateWait = limited;

// ---------- Groupes ----------
export type GroupKind = 'exam' | 'city' | 'university';
export type Group = { id: string; kind: GroupKind; name: string; syncState: 'queued' | 'sent' };

export async function joinGroup(db: SQLiteDatabase, userId: string, kind: GroupKind, name: string, now: number = Date.now()): Promise<{ ok: true; id: string } | { ok: false; reason: 'invalid' | 'content' | 'exists' }> {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean.length < 3 || clean.length > 60) return { ok: false, reason: 'invalid' };
  if (!checkContent(clean, { maxLen: 60 }).ok) return { ok: false, reason: 'content' };
  const dup = await db.getFirstAsync('SELECT id FROM g1_groups WHERE user_id = ? AND kind = ? AND name_key = ?', [userId, kind, norm(clean)]);
  if (dup) return { ok: false, reason: 'exists' };
  const id = newId('g1g');
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO g1_groups (id, user_id, kind, name, name_key, created_at) VALUES (?, ?, ?, ?, ?, ?)', [id, userId, kind, clean, norm(clean), now]);
    await enqueueChange(db, 'g1_group', id, 'upsert', { id, kind, name: clean }, now);
  });
  return { ok: true, id };
}
export async function listGroups(db: SQLiteDatabase, userId: string): Promise<Group[]> {
  const rows = await db.getAllAsync<{ id: string; kind: GroupKind; name: string; sync_state: 'queued' | 'sent' }>('SELECT id, kind, name, sync_state FROM g1_groups WHERE user_id = ? ORDER BY kind, name', [userId]);
  return rows.map((r) => ({ id: r.id, kind: r.kind, name: r.name, syncState: r.sync_state }));
}
export async function leaveGroup(db: SQLiteDatabase, userId: string, id: string, now: number = Date.now()): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM g1_groups WHERE user_id = ? AND id = ?', [userId, id]);
    await enqueueChange(db, 'g1_group', id, 'delete', null, now);
  });
}

// ---------- Publications ----------
export type PostKind = 'post' | 'question' | 'answer';
export type Post = { id: string; groupId: string | null; parentId: string | null; kind: PostKind; author: string; mine: boolean; title: string; body: string; status: 'queued' | 'sent' | 'held'; createdAt: number; replies: number };
type PostRow = { id: string; group_id: string | null; parent_id: string | null; kind: PostKind; author_pseudonym: string; mine: number; title: string | null; body: string; status: 'queued' | 'sent' | 'held'; created_at: number; replies?: number };
const toPost = (r: PostRow): Post => ({ id: r.id, groupId: r.group_id, parentId: r.parent_id, kind: r.kind, author: r.author_pseudonym, mine: r.mine === 1, title: r.title ?? '', body: r.body, status: r.status, createdAt: r.created_at, replies: r.replies ?? 0 });

export type SubmitInput = { kind: PostKind; title?: string; body: string; groupId?: string | null; parentId?: string | null };
export type SubmitResult = { ok: true; id: string; status: 'queued' | 'held' } | Denied;

/** Chaîne de contrôles : pseudonyme, règles acceptées, débit, contenu. Rien n'est écrit si un contrôle échoue. */
export async function submitPost(db: SQLiteDatabase, userId: string, input: SubmitInput, now: number = Date.now()): Promise<SubmitResult> {
  const profile = await getProfile(db, userId);
  if (!profile) return { ok: false, reason: 'no_pseudonym' };
  if (!profile.rulesAccepted) return { ok: false, reason: 'no_rules' };
  const wait = await limited(db, userId, 'post', now);
  if (wait > 0) return { ok: false, reason: 'rate_limited', waitMs: wait };
  const safety = await safetyState(db, userId, now);
  const recent = (await db.getAllAsync<{ body: string }>('SELECT body FROM g1_posts WHERE owner_user_id = ? AND mine = 1 ORDER BY created_at DESC LIMIT 5', [userId])).map((r) => r.body);
  const title = (input.title ?? '').trim();
  if (input.kind === 'question' && title.length < 5) return { ok: false, reason: 'invalid' };
  const checks = [checkContent(input.body, { minor: safety.minor, recent })];
  if (title) checks.push(checkContent(title, { minor: safety.minor, maxLen: MAX_TITLE }));
  const hard = [...new Set(checks.flatMap((c) => c.hard))];
  if (hard.length) return { ok: false, reason: 'content', flags: hard };
  const soft = [...new Set(checks.flatMap((c) => c.soft))];
  const id = newId('g1p'); const status = soft.length ? 'held' : 'queued';
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO g1_posts (id, owner_user_id, group_id, parent_id, kind, author_pseudonym, mine, title, body, status, flags, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
      [id, userId, input.groupId ?? null, input.parentId ?? null, input.kind, profile.pseudonym, title || null, input.body.trim(), status, soft.join(',') || null, now, now]);
    await recordAction(db, userId, 'post', now);
    if (status === 'held') await db.runAsync("INSERT INTO g1_mod_queue (id, user_id, post_id, reason, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)", [newId('g1m'), userId, id, soft.join(','), now]);
    else await enqueueChange(db, 'g1_post', id, 'upsert', { id, kind: input.kind, group: input.groupId ?? null, parent: input.parentId ?? null, author: profile.pseudonym, title: title || null, body: input.body.trim(), at: now }, now);
  });
  return { ok: true, id, status };
}

export async function listPosts(db: SQLiteDatabase, userId: string, opts: { groupId?: string | null; kind?: PostKind | 'all'; parentId?: string } = {}): Promise<Post[]> {
  const where = ['p.owner_user_id = ?', "p.status <> 'held'",
    'p.author_pseudonym NOT IN (SELECT pseudonym FROM g1_blocks WHERE user_id = p.owner_user_id)',
    'p.id NOT IN (SELECT post_id FROM g1_hidden WHERE user_id = p.owner_user_id)'];
  const args: (string | number)[] = [userId];
  if (opts.parentId) { where.push('p.parent_id = ?'); args.push(opts.parentId); } else {
    where.push('p.parent_id IS NULL');
    if (opts.groupId) { where.push('p.group_id = ?'); args.push(opts.groupId); }
    if (opts.kind && opts.kind !== 'all') { where.push('p.kind = ?'); args.push(opts.kind); }
  }
  const rows = await db.getAllAsync<PostRow>(
    `SELECT p.*, (SELECT COUNT(*) FROM g1_posts r WHERE r.parent_id = p.id AND r.status <> 'held') AS replies FROM g1_posts p WHERE ${where.join(' AND ')}
     ORDER BY p.created_at ${opts.parentId ? 'ASC' : 'DESC'} LIMIT 100`, args);
  return rows.map(toPost);
}
export async function getPost(db: SQLiteDatabase, userId: string, id: string): Promise<Post | null> {
  const r = await db.getFirstAsync<PostRow>('SELECT * FROM g1_posts WHERE owner_user_id = ? AND id = ?', [userId, id]);
  return r ? toPost(r) : null;
}

// ---------- Signalement, blocage, masquage ----------
export type ReportReason = 'spam' | 'insult' | 'personal' | 'scam' | 'minor' | 'other';
export const REPORT_REASONS: ReportReason[] = ['spam', 'insult', 'personal', 'scam', 'minor', 'other'];

export async function reportTarget(db: SQLiteDatabase, userId: string, kind: 'post' | 'pseudonym', targetId: string, reason: ReportReason, note = '', now: number = Date.now()): Promise<{ ok: true; id: string } | Denied> {
  const wait = await limited(db, userId, 'report', now);
  if (wait > 0) return { ok: false, reason: 'rate_limited', waitMs: wait };
  const id = newId('g1r'); const clean = note.trim().slice(0, 300);
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO g1_reports (id, user_id, target_kind, target_id, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, userId, kind, targetId, reason, clean || null, now]);
    await recordAction(db, userId, 'report', now);
    await enqueueChange(db, 'g1_report', id, 'upsert', { id, kind, target: targetId, reason, note: clean || null, at: now }, now);
    if (kind === 'post') await db.runAsync('INSERT OR IGNORE INTO g1_hidden (user_id, post_id, created_at) VALUES (?, ?, ?)', [userId, targetId, now]);
  });
  return { ok: true, id };
}
export async function blockPseudonym(db: SQLiteDatabase, userId: string, pseudonym: string, now: number = Date.now()): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT OR IGNORE INTO g1_blocks (user_id, pseudonym, created_at) VALUES (?, ?, ?)', [userId, pseudonym, now]);
    await enqueueChange(db, 'g1_block', `${userId}:${pseudonym}`, 'upsert', { pseudonym, at: now }, now);
  });
}
export async function unblockPseudonym(db: SQLiteDatabase, userId: string, pseudonym: string, now: number = Date.now()): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM g1_blocks WHERE user_id = ? AND pseudonym = ?', [userId, pseudonym]);
    await enqueueChange(db, 'g1_block', `${userId}:${pseudonym}`, 'delete', null, now);
  });
}
export const listBlocks = (db: SQLiteDatabase, userId: string) => db.getAllAsync<{ pseudonym: string; created_at: number }>('SELECT pseudonym, created_at FROM g1_blocks WHERE user_id = ? ORDER BY created_at DESC', [userId]);
export async function hidePost(db: SQLiteDatabase, userId: string, postId: string, now: number = Date.now()): Promise<void> {
  await db.runAsync('INSERT OR IGNORE INTO g1_hidden (user_id, post_id, created_at) VALUES (?, ?, ?)', [userId, postId, now]);
}
export const listReports = (db: SQLiteDatabase, userId: string) => db.getAllAsync<{ id: string; target_kind: string; reason: ReportReason; status: 'queued' | 'sent'; created_at: number }>('SELECT id, target_kind, reason, status, created_at FROM g1_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', [userId]);

// ---------- File de modération locale : messages « à relire » ----------
export type QueueItem = { id: string; postId: string; reason: string; body: string };
export async function listModQueue(db: SQLiteDatabase, userId: string): Promise<QueueItem[]> {
  const rows = await db.getAllAsync<{ id: string; post_id: string; reason: string; body: string }>(
    "SELECT q.id, q.post_id, q.reason, p.body FROM g1_mod_queue q JOIN g1_posts p ON p.id = q.post_id WHERE q.user_id = ? AND q.status = 'pending' ORDER BY q.created_at", [userId]);
  return rows.map((r) => ({ id: r.id, postId: r.post_id, reason: r.reason, body: r.body }));
}
/** « Envoyer quand même » (après relecture par la personne) ou « Supprimer ». Les règles bloquantes restent revérifiées. */
export async function resolveModItem(db: SQLiteDatabase, userId: string, queueId: string, action: 'release' | 'delete', now: number = Date.now()): Promise<boolean> {
  const q = await db.getFirstAsync<{ post_id: string }>("SELECT post_id FROM g1_mod_queue WHERE id = ? AND user_id = ? AND status = 'pending'", [queueId, userId]);
  if (!q) return false;
  const p = await db.getFirstAsync<PostRow>('SELECT * FROM g1_posts WHERE id = ?', [q.post_id]);
  if (!p) return false;
  await db.withTransactionAsync(async () => {
    if (action === 'delete' || !checkContent(p.body).ok) {
      await db.runAsync('DELETE FROM g1_posts WHERE id = ?', [q.post_id]);
      await db.runAsync("UPDATE g1_mod_queue SET status = 'deleted' WHERE id = ?", [queueId]);
    } else {
      await db.runAsync("UPDATE g1_posts SET status = 'queued', updated_at = ? WHERE id = ?", [now, q.post_id]);
      await db.runAsync("UPDATE g1_mod_queue SET status = 'released' WHERE id = ?", [queueId]);
      await enqueueChange(db, 'g1_post', p.id, 'upsert', { id: p.id, kind: p.kind, group: p.group_id, parent: p.parent_id, author: p.author_pseudonym, title: p.title, body: p.body, at: now }, now);
    }
  });
  return true;
}

// ---------- Messages privés ----------
export type Dm = { id: string; peer: string; direction: 'out' | 'in'; body: string; status: 'queued' | 'sent'; createdAt: number };
export async function sendDm(db: SQLiteDatabase, userId: string, peer: string, peerKind: PeerKind, body: string, now: number = Date.now()): Promise<{ ok: true; id: string } | Denied> {
  const profile = await getProfile(db, userId);
  if (!profile) return { ok: false, reason: 'no_pseudonym' };
  if (!profile.rulesAccepted) return { ok: false, reason: 'no_rules' };
  const safety = await safetyState(db, userId, now);
  const d = canDirectMessage(safety.minor, safety.guardian, peerKind);
  if (!d.allowed) return { ok: false, reason: d.reason === 'minor_no_guardian' ? 'minor_guardian' : 'minor_dm' };
  const p = peer.trim();
  if (p.length < 3 || !checkPseudonym(p, null).ok) return { ok: false, reason: 'invalid' };
  const blocked = await db.getFirstAsync('SELECT 1 AS x FROM g1_blocks WHERE user_id = ? AND pseudonym = ?', [userId, p]);
  if (blocked) return { ok: false, reason: 'invalid' };
  const wait = await limited(db, userId, 'dm', now);
  if (wait > 0) return { ok: false, reason: 'rate_limited', waitMs: wait };
  const c = checkContent(body, { minor: safety.minor });
  if (!c.ok) return { ok: false, reason: 'content', flags: c.hard };
  const id = newId('g1d');
  await db.withTransactionAsync(async () => {
    await db.runAsync("INSERT INTO g1_dm (id, user_id, peer_pseudonym, peer_kind, direction, body, created_at) VALUES (?, ?, ?, ?, 'out', ?, ?)", [id, userId, p, peerKind, body.trim(), now]);
    await recordAction(db, userId, 'dm', now);
    await enqueueChange(db, 'g1_dm', id, 'upsert', { id, to: p, body: body.trim(), at: now }, now);
  });
  return { ok: true, id };
}
export async function listDms(db: SQLiteDatabase, userId: string): Promise<Dm[]> {
  const rows = await db.getAllAsync<{ id: string; peer_pseudonym: string; direction: 'out' | 'in'; body: string; status: 'queued' | 'sent'; created_at: number }>(
    'SELECT id, peer_pseudonym, direction, body, status, created_at FROM g1_dm WHERE user_id = ? AND peer_pseudonym NOT IN (SELECT pseudonym FROM g1_blocks WHERE user_id = ?) ORDER BY created_at DESC LIMIT 100', [userId, userId]);
  return rows.map((r) => ({ id: r.id, peer: r.peer_pseudonym, direction: r.direction, body: r.body, status: r.status, createdAt: r.created_at }));
}
