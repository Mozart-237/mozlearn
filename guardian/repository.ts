import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { enqueueChange } from '../../sync/queue';
import { loadExtra } from '../identity/repository';
import { isMinor } from '../identity/account';
import { loadWindow } from '../analytics/repository';
import {
  EMPTY_RULES, INVITE_TTL_MS, SCOPES, consentsNeeded, generateInviteCode, inactivityAlert, isLooser, isValidCode, normalizeCode,
  screenState, shapeReport, validateRules, type Rules, type Scope, type ScreenState, type SharedReport,
} from './logic';

export { requireUser } from '../analytics/repository';
const DAY = 86_400_000;
export type GDenied = { ok: false; reason: 'invalid_code' | 'expired' | 'not_found' | 'not_active' | 'child_only' | 'minor_needs_guardian' | 'guardian_locked' | 'adult_child' | 'invalid' | 'not_shared' };
export type Link = { id: string; childId: string; guardian: string; code: string; minor: boolean; status: 'invited' | 'active' | 'revoked'; childConsentAt: number | null; guardianConsentAt: number | null; guardianSource: 'declared' | 'server' | null; expiresAt: number };
type LinkRow = { id: string; child_id: string; guardian_label: string; code: string; child_minor: number; status: Link['status']; child_consent_at: number | null; guardian_consent_at: number | null; guardian_consent_source: 'declared' | 'server' | null; expires_at: number };
const toLink = (r: LinkRow): Link => ({ id: r.id, childId: r.child_id, guardian: r.guardian_label, code: r.code, minor: r.child_minor === 1, status: r.status, childConsentAt: r.child_consent_at, guardianConsentAt: r.guardian_consent_at, guardianSource: r.guardian_consent_source, expiresAt: r.expires_at });

/** Journal des actions (qui a partagé / révoqué / consulté quoi, quand). Lisible par l'enfant. */
export async function audit(db: SQLiteDatabase, userId: string, domain: 'guardian' | 'school' | 'ecosystem', action: string, ref: string | null, now: number): Promise<void> {
  await db.runAsync('INSERT INTO g3_audit (id, user_id, domain, action, ref, at) VALUES (?, ?, ?, ?, ?, ?)', [newId('aud'), userId, domain, action, ref, now]);
}
export async function listAudit(db: SQLiteDatabase, userId: string, domain?: 'guardian' | 'school' | 'ecosystem', limit = 50): Promise<{ id: string; domain: string; action: string; ref: string | null; at: number }[]> {
  return db.getAllAsync('SELECT id, domain, action, ref, at FROM g3_audit WHERE user_id = ?' + (domain ? ' AND domain = ?' : '') + ' ORDER BY at DESC, rowid DESC LIMIT ?', domain ? [userId, domain, limit] : [userId, limit]);
}

export async function childIsMinor(db: SQLiteDatabase, userId: string, now: number): Promise<boolean> {
  return isMinor((await loadExtra(db, userId)).birthYear, new Date(now).getUTCFullYear());
}

// ---------- Lien parent-enfant ----------
/** L'enfant crée une invitation : ce geste vaut son accord. Les anciennes invitations en attente sont annulées. */
export async function createInvite(db: SQLiteDatabase, childId: string, childAccepts: boolean, now: number = Date.now(), rand: () => number = Math.random): Promise<{ ok: true; link: Link } | GDenied> {
  if (!childAccepts) return { ok: false, reason: 'invalid' };
  await db.runAsync("UPDATE g3_links SET status = 'revoked', updated_at = ? WHERE child_id = ? AND status = 'invited'", [now, childId]);
  const minor = await childIsMinor(db, childId, now);
  let code = generateInviteCode(rand);
  for (let i = 0; i < 8 && (await db.getFirstAsync('SELECT 1 FROM g3_links WHERE code = ?', [code])); i++) code = generateInviteCode(rand);
  const id = newId('gl');
  await db.runAsync('INSERT INTO g3_links (id, child_id, code, child_minor, status, child_consent_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, childId, code, minor ? 1 : 0, 'invited', now, now + INVITE_TTL_MS, now, now]);
  await audit(db, childId, 'guardian', 'invite_created', id, now);
  const link = (await getLink(db, id))!;
  await enqueueChange(db, 'g3_link', id, 'upsert', { id, childId, code, minor, status: 'invited', childConsentAt: now }, now);
  return { ok: true, link };
}
/** Le parent saisit le code sur cet appareil : accord DÉCLARÉ (non vérifié) tant qu'un serveur ne l'a pas confirmé. */
export async function acceptInvite(db: SQLiteDatabase, rawCode: string, guardianLabel: string, now: number = Date.now()): Promise<{ ok: true; link: Link } | GDenied> {
  if (!isValidCode(rawCode) || !guardianLabel.trim()) return { ok: false, reason: 'invalid_code' };
  const r = await db.getFirstAsync<LinkRow>('SELECT * FROM g3_links WHERE code = ?', [normalizeCode(rawCode)]);
  if (!r || r.status !== 'invited') return { ok: false, reason: 'not_found' };
  if (r.expires_at < now) return { ok: false, reason: 'expired' };
  await db.runAsync("UPDATE g3_links SET status = 'active', guardian_label = ?, guardian_consent_at = ?, guardian_consent_source = 'declared', updated_at = ? WHERE id = ?", [guardianLabel.trim().slice(0, 60), now, now, r.id]);
  await audit(db, r.child_id, 'guardian', 'link_active', r.id, now);
  const link = (await getLink(db, r.id))!;
  await enqueueChange(db, 'g3_link', r.id, 'upsert', { id: r.id, childId: r.child_id, status: 'active', guardianConsentAt: now, source: 'declared' }, now);
  return { ok: true, link };
}
export async function getLink(db: SQLiteDatabase, id: string): Promise<Link | null> {
  const r = await db.getFirstAsync<LinkRow>('SELECT * FROM g3_links WHERE id = ?', [id]); return r ? toLink(r) : null;
}
export async function listLinks(db: SQLiteDatabase, childId: string): Promise<Link[]> {
  return (await db.getAllAsync<LinkRow>("SELECT * FROM g3_links WHERE child_id = ? AND status != 'revoked' ORDER BY created_at DESC", [childId])).map(toLink);
}
/** Révocation : l'enfant majeur à tout moment ; l'enfant mineur seulement via le parent (protection). Tout est journalisé. */
export async function revokeLink(db: SQLiteDatabase, linkId: string, by: 'child' | 'guardian', now: number = Date.now()): Promise<{ ok: true } | GDenied> {
  const l = await getLink(db, linkId); if (!l || l.status === 'revoked') return { ok: false, reason: 'not_found' };
  if (by === 'child' && !consentsNeeded(l.minor).childCanRevoke && l.status === 'active') return { ok: false, reason: 'minor_needs_guardian' };
  await db.runAsync("UPDATE g3_links SET status = 'revoked', updated_at = ? WHERE id = ?", [now, linkId]);
  await db.runAsync('UPDATE g3_shares SET enabled = 0, updated_at = ? WHERE link_id = ?', [now, linkId]);
  await audit(db, l.childId, 'guardian', `link_revoked_by_${by}`, linkId, now);
  await enqueueChange(db, 'g3_link', linkId, 'upsert', { id: linkId, status: 'revoked', by }, now);
  return { ok: true };
}

// ---------- Partage (minimisation : tout désactivé par défaut) ----------
export async function getShares(db: SQLiteDatabase, linkId: string): Promise<Record<Scope, boolean>> {
  const rows = await db.getAllAsync<{ scope: Scope; enabled: number }>('SELECT scope, enabled FROM g3_shares WHERE link_id = ?', [linkId]);
  const out = Object.fromEntries(SCOPES.map((s) => [s, false])) as Record<Scope, boolean>;
  for (const r of rows) out[r.scope] = r.enabled === 1;
  return out;
}
/** Désactiver est toujours permis (à tout âge) ; activer exige un lien actif. */
export async function setShare(db: SQLiteDatabase, linkId: string, scope: Scope, enabled: boolean, now: number = Date.now()): Promise<{ ok: true } | GDenied> {
  const l = await getLink(db, linkId); if (!l) return { ok: false, reason: 'not_found' };
  if (enabled && l.status !== 'active') return { ok: false, reason: 'not_active' };
  await db.runAsync('INSERT INTO g3_shares (link_id, scope, enabled, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(link_id, scope) DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at', [linkId, scope, enabled ? 1 : 0, now]);
  await audit(db, l.childId, 'guardian', `share_${enabled ? 'on' : 'off'}:${scope}`, linkId, now);
  await enqueueChange(db, 'g3_share', `${linkId}:${scope}`, 'upsert', { linkId, scope, enabled }, now);
  return { ok: true };
}

// ---------- Rapport hebdomadaire local et vue de l'enfant ----------
export type WeeklyReport = { startDay: string; endDay: string; shared: SharedReport; scopes: Scope[] };
const dayStr = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** Rapport des 7 derniers jours calculé sur l'appareil. Exclut tout ce qui n'est pas partagé. */
export async function buildWeeklyReport(db: SQLiteDatabase, linkId: string, now: number = Date.now()): Promise<{ ok: true; report: WeeklyReport } | GDenied> {
  const l = await getLink(db, linkId); if (!l || l.status !== 'active') return { ok: false, reason: 'not_active' };
  const sh = await getShares(db, linkId);
  if (!sh.weekly_report) return { ok: false, reason: 'not_shared' };
  const enabled = new Set(SCOPES.filter((s) => sh[s]));
  const w = await loadWindow(db, l.childId, now - 7 * DAY, now + 1);
  const shared = shapeReport({ answered: w.answered, correct: w.correct, lessonsDone: w.lessonsDone, cardsReviewed: w.cardsReviewed, activeDays: w.activeDays.length, studyMin: Math.round(w.studySec / 60) }, enabled);
  await audit(db, l.childId, 'guardian', 'report_built', linkId, now);
  return { ok: true, report: { startDay: dayStr(now - 7 * DAY), endDay: dayStr(now), shared, scopes: [...enabled] } };
}
/** Consultation en lecture seule par l'enfant : exactement ce que le parent peut voir. */
export const childView = buildWeeklyReport;

// ---------- Temps d'écran, horaires, inactivité ----------
export async function getRules(db: SQLiteDatabase, userId: string): Promise<{ rules: Rules; setBy: 'child' | 'guardian' | null }> {
  const r = await db.getFirstAsync<{ daily_limit_min: number | null; quiet_start_min: number | null; quiet_end_min: number | null; inactivity_days: number | null; set_by: 'child' | 'guardian' }>('SELECT * FROM g3_screen_rules WHERE user_id = ?', [userId]);
  return r ? { rules: { dailyLimitMin: r.daily_limit_min, quietStartMin: r.quiet_start_min, quietEndMin: r.quiet_end_min, inactivityDays: r.inactivity_days }, setBy: r.set_by } : { rules: EMPTY_RULES, setBy: null };
}
/** Un parent ne règle que le temps d'un enfant MINEUR avec lien actif ; l'enfant mineur ne peut pas assouplir une règle posée par le parent. */
export async function setRules(db: SQLiteDatabase, childId: string, rules: Rules, by: 'child' | 'guardian', now: number = Date.now()): Promise<{ ok: true } | GDenied> {
  if (!validateRules(rules)) return { ok: false, reason: 'invalid' };
  const minor = await childIsMinor(db, childId, now);
  const cur = await getRules(db, childId);
  if (by === 'guardian') {
    const active = (await listLinks(db, childId)).some((l) => l.status === 'active');
    if (!active) return { ok: false, reason: 'not_active' };
    if (!minor) return { ok: false, reason: 'adult_child' };
  } else if (minor && cur.setBy === 'guardian' && isLooser(cur.rules, rules)) return { ok: false, reason: 'guardian_locked' };
  await db.runAsync(`INSERT INTO g3_screen_rules (user_id, daily_limit_min, quiet_start_min, quiet_end_min, inactivity_days, set_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET daily_limit_min = excluded.daily_limit_min, quiet_start_min = excluded.quiet_start_min, quiet_end_min = excluded.quiet_end_min, inactivity_days = excluded.inactivity_days, set_by = excluded.set_by, updated_at = excluded.updated_at`,
  [childId, rules.dailyLimitMin, rules.quietStartMin, rules.quietEndMin, rules.inactivityDays, by, now]);
  await audit(db, childId, 'guardian', `rules_set_by_${by}`, null, now);
  await enqueueChange(db, 'g3_screen_rules', childId, 'upsert', { userId: childId, ...rules, setBy: by }, now);
  return { ok: true };
}
/** État du temps d'écran du jour (minutes d'étude mesurées localement) ; `nowMin` = minutes depuis minuit locales. */
export async function screenStatus(db: SQLiteDatabase, userId: string, nowMin: number, now: number = Date.now()): Promise<{ state: ScreenState; usedMin: number; leftMin: number | null }> {
  const { rules } = await getRules(db, userId);
  const start = Date.parse(`${dayStr(now)}T00:00:00Z`);
  const w = await loadWindow(db, userId, start, now + 1);
  const usedMin = Math.round(w.studySec / 60);
  return { ...screenState(usedMin, nowMin, rules), usedMin };
}
/** Alerte d'inactivité : seulement si le seuil est réglé, le lien actif et la catégorie « alertes » partagée. */
export async function inactivityStatus(db: SQLiteDatabase, childId: string, now: number = Date.now()): Promise<{ alert: boolean; days: number | null }> {
  const { rules } = await getRules(db, childId);
  const links = (await listLinks(db, childId)).filter((l) => l.status === 'active');
  let shared = false; for (const l of links) if ((await getShares(db, l.id)).alerts) shared = true;
  if (rules.inactivityDays === null || !shared) return { alert: false, days: rules.inactivityDays };
  const w = await loadWindow(db, childId, now - rules.inactivityDays * DAY, now + 1);
  return { alert: inactivityAlert(w.activeDays.length, rules.inactivityDays), days: rules.inactivityDays };
}
