import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { enqueueChange } from '../../sync/queue';
import { audit } from '../guardian/repository';
import { formatCode, generateInviteCode, isValidCode, normalizeCode } from '../guardian/logic';
import { aggregateView, toCsv, validTitle, type AggView } from './logic';
import type { RemoteStat, SchoolTransport } from './transport';

export { requireUser } from '../analytics/repository';
export type SDenied = { ok: false; reason: 'invalid' | 'past' | 'not_found' | 'invalid_code' | 'duplicate' };
export type ClassRow = { id: string; name: string; level: string; code: string; status: 'queued' | 'active' | 'archived'; createdAt: number };
type CRow = { id: string; name: string; level: string | null; code: string | null; status: ClassRow['status']; created_at: number };
const toClass = (r: CRow): ClassRow => ({ id: r.id, name: r.name, level: r.level ?? '', code: r.code ?? '', status: r.status, createdAt: r.created_at });

export async function createClass(db: SQLiteDatabase, userId: string, i: { name: string; level?: string }, now: number = Date.now(), rand: () => number = Math.random): Promise<{ ok: true; id: string; code: string } | SDenied> {
  if (i.name.trim().length < 2 || i.name.trim().length > 80) return { ok: false, reason: 'invalid' };
  let code = generateInviteCode(rand);
  for (let n = 0; n < 8 && (await db.getFirstAsync('SELECT 1 FROM g3_classes WHERE code = ?', [code])); n++) code = generateInviteCode(rand);
  const id = newId('cls');
  await db.runAsync('INSERT INTO g3_classes (id, user_id, name, level, code, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, userId, i.name.trim(), (i.level ?? '').trim().slice(0, 40) || null, code, 'queued', now, now]);
  await audit(db, userId, 'school', 'class_created', id, now);
  await enqueueChange(db, 'g3_class', id, 'upsert', { id, name: i.name.trim(), level: i.level ?? null, code }, now);
  return { ok: true, id, code };
}
export async function listClasses(db: SQLiteDatabase, userId: string): Promise<ClassRow[]> {
  return (await db.getAllAsync<CRow>("SELECT * FROM g3_classes WHERE user_id = ? AND status != 'archived' ORDER BY created_at DESC", [userId])).map(toClass);
}
export async function getClass(db: SQLiteDatabase, userId: string, id: string): Promise<ClassRow | null> {
  const r = await db.getFirstAsync<CRow>('SELECT * FROM g3_classes WHERE id = ? AND user_id = ?', [id, userId]); return r ? toClass(r) : null;
}
export async function archiveClass(db: SQLiteDatabase, userId: string, id: string, now: number = Date.now()): Promise<void> {
  await db.runAsync("UPDATE g3_classes SET status = 'archived', updated_at = ? WHERE id = ? AND user_id = ?", [now, id, userId]);
  await audit(db, userId, 'school', 'class_archived', id, now);
  await enqueueChange(db, 'g3_class', id, 'upsert', { id, status: 'archived' }, now);
}

export type Assignment = { id: string; classId: string; title: string; kind: 'lesson' | 'exercise' | 'test' | 'other'; refId: string | null; dueAt: number | null; status: 'queued' | 'sent' | 'closed' };
type ARow = { id: string; class_id: string; title: string; kind: Assignment['kind']; ref_id: string | null; due_at: number | null; status: Assignment['status'] };
const toAssign = (r: ARow): Assignment => ({ id: r.id, classId: r.class_id, title: r.title, kind: r.kind, refId: r.ref_id, dueAt: r.due_at, status: r.status });
export async function addAssignment(db: SQLiteDatabase, userId: string, classId: string, i: { title: string; kind: Assignment['kind']; refId?: string | null; dueAt?: number | null }, now: number = Date.now()): Promise<{ ok: true; id: string } | SDenied> {
  if (!(await getClass(db, userId, classId))) return { ok: false, reason: 'not_found' };
  if (!validTitle(i.title)) return { ok: false, reason: 'invalid' };
  if (i.dueAt != null && (!Number.isFinite(i.dueAt) || i.dueAt <= now)) return { ok: false, reason: 'past' };
  const id = newId('asg');
  await db.runAsync('INSERT INTO g3_assignments (id, user_id, class_id, title, kind, ref_id, due_at, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [id, userId, classId, i.title.trim(), i.kind, i.refId ?? null, i.dueAt ?? null, 'queued', now, now]);
  await audit(db, userId, 'school', 'assignment_created', id, now);
  await enqueueChange(db, 'g3_assignment', id, 'upsert', { id, classId, title: i.title.trim(), kind: i.kind, refId: i.refId ?? null, dueAt: i.dueAt ?? null }, now);
  return { ok: true, id };
}
export async function listAssignments(db: SQLiteDatabase, userId: string, classId: string): Promise<Assignment[]> {
  return (await db.getAllAsync<ARow>('SELECT * FROM g3_assignments WHERE user_id = ? AND class_id = ? ORDER BY COALESCE(due_at, 9e15), created_at', [userId, classId])).map(toAssign);
}

/** Agrégats reçus du serveur. Réponse d'une simulation : rien n'est retenu. */
export async function cacheStats(db: SQLiteDatabase, classId: string, stats: RemoteStat[], simulated: boolean, now: number = Date.now()): Promise<number> {
  if (simulated) return 0;
  for (const s of stats) {
    await db.runAsync(`INSERT INTO g3_class_stats (class_id, assignment_id, member_count, done_count, avg_percent, updated_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(class_id, assignment_id) DO UPDATE SET member_count = excluded.member_count, done_count = excluded.done_count, avg_percent = excluded.avg_percent, updated_at = excluded.updated_at`,
    [classId, s.assignmentId ?? '', s.memberCount, s.doneCount, s.avgPercent, now]);
  }
  return stats.length;
}
export type SummaryRow = { assignmentId: string; title: string; dueAt: number | null; view: AggView };
/** Suivi collectif : une ligne « classe entière » puis une ligne par devoir ; jamais de donnée individuelle. */
export async function classSummary(db: SQLiteDatabase, userId: string, classId: string, classLabel: string): Promise<SummaryRow[]> {
  const stats = await db.getAllAsync<{ assignment_id: string; member_count: number; done_count: number; avg_percent: number | null }>('SELECT * FROM g3_class_stats WHERE class_id = ?', [classId]);
  const by = new Map(stats.map((s) => [s.assignment_id, { memberCount: s.member_count, doneCount: s.done_count, avgPercent: s.avg_percent }]));
  const rows: SummaryRow[] = [{ assignmentId: '', title: classLabel, dueAt: null, view: aggregateView(by.get('') ?? null) }];
  for (const a of await listAssignments(db, userId, classId)) rows.push({ assignmentId: a.id, title: a.title, dueAt: a.dueAt, view: aggregateView(by.get(a.id) ?? null) });
  return rows;
}
/** Export CSV agrégé (les lignes sous le seuil d'anonymat sont vides). */
export async function exportClassCsv(db: SQLiteDatabase, userId: string, classId: string, header: string[], now: number = Date.now()): Promise<string | null> {
  const c = await getClass(db, userId, classId); if (!c) return null;
  const rows = await classSummary(db, userId, classId, c.name);
  const out: (string | number | null)[][] = [header];
  for (const r of rows) out.push([r.title, r.dueAt ? new Date(r.dueAt).toISOString().slice(0, 10) : null, r.view.hidden ? null : r.view.memberCount, r.view.hidden ? null : r.view.donePct, r.view.hidden ? null : r.view.avgPercent]);
  await audit(db, userId, 'school', 'export_csv', classId, now);
  return toCsv(out);
}

// ---------- Élève : rejoindre une classe par code ----------
export type Membership = { id: string; code: string; status: 'pending' | 'joined' | 'left' };
export async function joinClass(db: SQLiteDatabase, userId: string, rawCode: string, now: number = Date.now()): Promise<{ ok: true; id: string } | SDenied> {
  if (!isValidCode(rawCode)) return { ok: false, reason: 'invalid_code' };
  const code = normalizeCode(rawCode);
  if (await db.getFirstAsync("SELECT 1 FROM g3_memberships WHERE user_id = ? AND class_code = ? AND status != 'left'", [userId, code])) return { ok: false, reason: 'duplicate' };
  const id = newId('mem');
  await db.runAsync("INSERT INTO g3_memberships (id, user_id, class_code, status, created_at, updated_at) VALUES (?, ?, ?, 'pending', ?, ?)", [id, userId, code, now, now]);
  await audit(db, userId, 'school', 'join_requested', id, now);
  await enqueueChange(db, 'g3_membership', id, 'upsert', { id, code, status: 'pending' }, now);
  return { ok: true, id };
}
export async function listMemberships(db: SQLiteDatabase, userId: string): Promise<Membership[]> {
  return (await db.getAllAsync<{ id: string; class_code: string; status: Membership['status'] }>("SELECT id, class_code, status FROM g3_memberships WHERE user_id = ? AND status != 'left' ORDER BY created_at DESC", [userId])).map((r) => ({ id: r.id, code: formatCode(r.class_code), status: r.status }));
}
export async function leaveClass(db: SQLiteDatabase, userId: string, id: string, now: number = Date.now()): Promise<void> {
  await db.runAsync("UPDATE g3_memberships SET status = 'left', updated_at = ? WHERE id = ? AND user_id = ?", [now, id, userId]);
  await audit(db, userId, 'school', 'class_left', id, now);
  await enqueueChange(db, 'g3_membership', id, 'upsert', { id, status: 'left' }, now);
}

/** Envoi : en simulation rien n'est confirmé, tout reste « en attente ». */
export async function flushSchool(db: SQLiteDatabase, userId: string, tr: SchoolTransport): Promise<{ sent: number; pending: number; simulated: boolean }> {
  const classes = await db.getAllAsync<CRow>("SELECT * FROM g3_classes WHERE user_id = ? AND status = 'queued'", [userId]);
  const rc = await tr.pushClasses(classes.map((c) => ({ id: c.id, name: c.name, level: c.level, code: c.code })));
  for (const id of rc.accepted) await db.runAsync("UPDATE g3_classes SET status = 'active' WHERE id = ? AND user_id = ?", [id, userId]);
  const asg = await db.getAllAsync<ARow>("SELECT * FROM g3_assignments WHERE user_id = ? AND status = 'queued'", [userId]);
  const ra = await tr.pushAssignments(asg.map((a) => ({ id: a.id, classId: a.class_id, title: a.title, kind: a.kind, refId: a.ref_id, dueAt: a.due_at })));
  for (const id of ra.accepted) await db.runAsync("UPDATE g3_assignments SET status = 'sent' WHERE id = ? AND user_id = ?", [id, userId]);
  const sent = rc.accepted.length + ra.accepted.length;
  return { sent, pending: classes.length + asg.length - sent, simulated: tr.simulated };
}
