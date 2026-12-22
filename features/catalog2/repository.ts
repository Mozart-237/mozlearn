// Lot b1 : accès à la base pour le catalogue 2 (fonctions async prenant `db`).
import type { SQLiteDatabase } from 'expo-sqlite';
import type { ExamCategory } from '../../data/types';
import type { Lang } from '../../i18n';
import { localized } from '../../db/helpers';
import { getSetting, setSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { newId } from '../../db/helpers';
import { todayLocal } from '../onboarding/repository';
import { setExamAlert } from '../catalog/repository';
import type { EligibilityScope, ExamKind, ExamSection, LevelCode, Reliability } from './model';
import type { ExamRow } from './filters';
import { buildCalendar, dueReminders, nextEstimateMonth, nextKeyDate, type CalEvent } from './calendar';
import type { Criterion } from './eligibility';
import type { SelectedExam } from './bases';
import type { CompareInput } from './compare';
import { CHARTER_VERSION, detectAnomalies, detectBurst, singleUseKey, type Anomaly, type AnswerSample } from './integrity';
import { validateReport, type ReportDraft, type ReportTransport } from './reports';

export async function currentUserId(db: SQLiteDatabase): Promise<string | null> {
  return getSetting(db, 'current_user_id');
}

// ---------------- Liste ----------------
type RowDb = {
  id: string; code: string; name_i18n: string; institution: string | null; category: string; verified: number; country_iso: string;
  section: string; kind: string; level_text: string | null; popularity: number; reliability: string; zone_text: string | null;
  eligibility_scope: string;
};

export async function loadCalendarEvents(db: SQLiteDatabase, examIds?: string[]): Promise<CalEvent[]> {
  const rows = await db.getAllAsync<{
    id: string; exam_id: string; kind: string; date_start: string; date_end: string | null; precision: string;
    reliability: string; estimate: number; approx: number; label: string | null;
  }>('SELECT id, exam_id, kind, date_start, date_end, precision, reliability, estimate, approx, label FROM ex_events');
  const set = examIds ? new Set(examIds) : null;
  return rows
    .filter((r) => !set || set.has(r.exam_id))
    .map((r) => ({
      id: r.id, examId: r.exam_id, kind: r.kind as CalEvent['kind'], start: r.date_start, end: r.date_end,
      precision: r.precision as CalEvent['precision'], reliability: r.reliability as Reliability, estimate: r.estimate === 1,
      approx: r.approx === 1, label: r.label,
    }));
}

export async function loadCriteria(db: SQLiteDatabase): Promise<Map<string, Criterion[]>> {
  const rows = await db.getAllAsync<{ exam_id: string; kind: string; value: string }>('SELECT exam_id, kind, value FROM ex_criteria');
  const map = new Map<string, Criterion[]>();
  for (const r of rows) {
    const list = map.get(r.exam_id) ?? [];
    list.push({ kind: r.kind as Criterion['kind'], value: r.value });
    map.set(r.exam_id, list);
  }
  return map;
}

export async function loadExamRows(db: SQLiteDatabase, lang: Lang, today: string = todayLocal()): Promise<ExamRow[]> {
  const exams = await db.getAllAsync<RowDb>(
    `SELECT e.id, e.code, e.name_i18n, e.institution, e.category, e.verified, c.iso2 AS country_iso,
            x.section, x.kind, x.level_text, x.popularity, x.reliability, x.zone_text, x.eligibility_scope
     FROM exams e JOIN ex_ext x ON x.exam_id = e.id JOIN countries c ON c.id = e.country_id WHERE e.active = 1`,
  );
  const fams = await db.getAllAsync<{ exam_id: string; family_code: string }>('SELECT exam_id, family_code FROM ex_exam_families ORDER BY position');
  const lvls = await db.getAllAsync<{ exam_id: string; level: string }>('SELECT exam_id, level FROM ex_exam_levels');
  const ctry = await db.getAllAsync<{ exam_id: string; iso2: string; role: string }>('SELECT exam_id, iso2, role FROM ex_exam_countries');
  const events = await loadCalendarEvents(db);
  const userId = await currentUserId(db);
  const alerts = userId ? await db.getAllAsync<{ exam_id: string }>('SELECT exam_id FROM exam_alerts WHERE user_id = ?', [userId]) : [];
  const chosen = userId ? await db.getAllAsync<{ exam_id: string }>('SELECT exam_id FROM b1_choices WHERE user_id = ?', [userId]) : [];
  const subscribed = new Set(alerts.map((a) => a.exam_id));
  const chosenSet = new Set(chosen.map((a) => a.exam_id));
  return exams.map((e) => {
    const ev = events.filter((x) => x.examId === e.id);
    const next = nextKeyDate(ev, today);
    const hostIso = e.country_iso === 'INT' ? null : e.country_iso;
    return {
      id: e.id, code: e.code, name: localized(e.name_i18n, lang), org: e.institution ?? '', category: e.category as ExamCategory,
      section: e.section as ExamSection, kind: e.kind as ExamKind, hostIso,
      families: fams.filter((f) => f.exam_id === e.id).map((f) => f.family_code),
      levels: lvls.filter((l) => l.exam_id === e.id).map((l) => l.level as LevelCode),
      levelText: e.level_text ?? '', pop: e.popularity, rel: e.reliability as Reliability, zone: e.zone_text ?? '',
      scope: e.eligibility_scope as EligibilityScope,
      eligibleIso: ctry.filter((c) => c.exam_id === e.id && c.role === 'eligible').map((c) => c.iso2),
      sitIso: ctry.filter((c) => c.exam_id === e.id && c.role === 'sit').map((c) => c.iso2),
      verified: e.verified === 1, isExample: e.code.startsWith('DEMO-'),
      nextDate: next ? next.start : null, estMonth: nextEstimateMonth(ev, today),
      subscribed: subscribed.has(e.id), chosen: chosenSet.has(e.id),
    };
  });
}

// ---------------- Fiche complète ----------------
export type SheetPaper = {
  id: string; key: string | null; name: string; coef: number; durationMin: number | null; format: string; maxScore: number;
  scaleKnown: boolean; negative: number; questions: number | null; eliminatory: boolean; base: string | null;
  rule: { kind: string; threshold: number; scale: number | null; weight: number | null; note: string } | null; note: string | null;
};
export type Sheet2 = {
  row: ExamRow;
  org: string; section: ExamSection; kind: ExamKind; levelText: string; papersText: string; calText: string; estText: string;
  zoneText: string; sitMode: string; sourceLabel: string; lastChecked: string | null; toConfirm: boolean; note: string | null;
  seeAlso: { id: string; name: string } | null; officialSite: string | null; description: string;
  events: CalEvent[]; papers: SheetPaper[]; conditions: string[]; documents: string[];
  notes: { kind: string; text: string }[]; schools: { code: string; name: string; city: string | null; website: string | null; recruits: string | null }[];
  changelog: { year: number; text: string }[]; stats: { metric: string; value: number; max: number | null; approx: boolean; year: number | null; note: string | null }[];
  criteria: Criterion[]; sources: { label: string; domain: string | null }[]; bases: string[];
  fees: { amount: number; currency: string; year: number }[]; programCount: number; docCount: number; methodCount: number;
  families: { code: string; name: string }[];
};

export async function loadSheet2(db: SQLiteDatabase, examId: string, lang: Lang, today: string = todayLocal()): Promise<Sheet2 | null> {
  const rows = await loadExamRows(db, lang, today);
  const row = rows.find((r) => r.id === examId);
  if (!row) return null;
  const e = await db.getFirstAsync<{
    description_i18n: string | null; official_site: string | null; organizer: string | null; level_text: string | null; papers_text: string | null;
    cal_text: string | null; est_text: string | null; zone_text: string | null; sit_mode: string; source_label: string | null;
    last_checked: string | null; to_confirm: number; see_also_exam_id: string | null; note: string | null;
  }>(
    `SELECT e.description_i18n, e.official_site, x.organizer, x.level_text, x.papers_text, x.cal_text, x.est_text, x.zone_text,
            x.sit_mode, x.source_label, x.last_checked, x.to_confirm, x.see_also_exam_id, x.note
     FROM exams e JOIN ex_ext x ON x.exam_id = e.id WHERE e.id = ?`, [examId]);
  if (!e) return null;
  const events = await loadCalendarEvents(db, [examId]);
  const papers = await db.getAllAsync<{
    id: string; name_i18n: string; coefficient: number; duration_min: number | null; format: string; max_score: number;
    negative_marking: number; eliminatory: number; paper_key: string | null; base_code: string | null; questions: number | null;
    scale_known: number | null; rule_kind: string | null; rule_threshold: number | null; rule_scale: number | null;
    rule_weight: number | null; rule_note: string | null; note: string | null;
  }>(
    `SELECT p.id, p.name_i18n, p.coefficient, p.duration_min, p.format, p.max_score, p.negative_marking, p.eliminatory,
            x.paper_key, x.base_code, x.questions, x.scale_known, x.rule_kind, x.rule_threshold, x.rule_scale, x.rule_weight, x.rule_note, x.note
     FROM exam_papers p LEFT JOIN ex_paper_ext x ON x.paper_id = p.id WHERE p.exam_id = ? ORDER BY COALESCE(x.position, 99), p.id`, [examId]);
  const reqs = await db.getAllAsync<{ kind: string; text_i18n: string }>('SELECT kind, text_i18n FROM exam_requirements WHERE exam_id = ? ORDER BY kind, position', [examId]);
  const notes = await db.getAllAsync<{ kind: string; text: string }>('SELECT kind, text FROM ex_notes WHERE exam_id = ? ORDER BY position', [examId]);
  const schools = await db.getAllAsync<{ code: string; name: string; city: string | null; website: string | null; recruits: string | null }>(
    `SELECT s.code, s.name, s.city, s.website, l.recruits FROM ex_exam_schools l JOIN ex_schools s ON s.code = l.school_code WHERE l.exam_id = ? ORDER BY s.code`, [examId]);
  const changelog = await db.getAllAsync<{ year: number; text: string }>('SELECT year, text FROM ex_changelog WHERE exam_id = ? ORDER BY year DESC, id', [examId]);
  const stats = await db.getAllAsync<{ metric: string; value: number; value_max: number | null; approx: number; year: number | null; note: string | null }>(
    'SELECT metric, value, value_max, approx, year, note FROM ex_stats WHERE exam_id = ? ORDER BY id', [examId]);
  const criteria = (await loadCriteria(db)).get(examId) ?? [];
  const hostIso = row.hostIso;
  const sources = await db.getAllAsync<{ label: string; domain: string | null }>(
    `SELECT DISTINCT s.label, s.domain FROM ex_sources s
     WHERE s.id IN (SELECT source_id FROM ex_exam_sources WHERE exam_id = ?) OR (? IS NOT NULL AND s.iso2 = ?)
     ORDER BY s.label`, [examId, hostIso, hostIso]);
  const fees = await db.getAllAsync<{ fee_amount: number; fee_currency: string; year: number }>(
    'SELECT fee_amount, fee_currency, year FROM exam_editions WHERE exam_id = ? AND fee_amount IS NOT NULL ORDER BY year DESC', [examId]);
  const bases = await baseCodesOf(db, examId);
  const programCount = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM ex_program_sections WHERE exam_id = ?', [examId]))?.n ?? 0;
  const docCount = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM ex_docs WHERE exam_id = ?', [examId]))?.n ?? 0;
  const methodCount = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM ex_methods WHERE exam_id = ?', [examId]))?.n ?? 0;
  const famNames = await db.getAllAsync<{ code: string; name_i18n: string }>(
    'SELECT f.code, f.name_i18n FROM ex_families f JOIN ex_exam_families l ON l.family_code = f.code WHERE l.exam_id = ? ORDER BY l.position', [examId]);
  let seeAlso: Sheet2['seeAlso'] = null;
  if (e.see_also_exam_id) {
    const o = await db.getFirstAsync<{ name_i18n: string }>('SELECT name_i18n FROM exams WHERE id = ?', [e.see_also_exam_id]);
    if (o) seeAlso = { id: e.see_also_exam_id, name: localized(o.name_i18n, lang) };
  }
  return {
    row, org: e.organizer ?? '', section: row.section, kind: row.kind, levelText: e.level_text ?? '', papersText: e.papers_text ?? '',
    calText: e.cal_text ?? '', estText: e.est_text ?? '', zoneText: e.zone_text ?? '', sitMode: e.sit_mode, sourceLabel: e.source_label ?? '',
    lastChecked: e.last_checked, toConfirm: e.to_confirm === 1, note: e.note, seeAlso, officialSite: e.official_site,
    description: localized(e.description_i18n, lang), events,
    papers: papers.map((p) => ({
      id: p.id, key: p.paper_key, name: localized(p.name_i18n, lang), coef: p.coefficient, durationMin: p.duration_min, format: p.format,
      maxScore: p.max_score, scaleKnown: p.scale_known === 1, negative: p.negative_marking, questions: p.questions,
      eliminatory: p.eliminatory === 1, base: p.base_code,
      rule: p.rule_kind ? { kind: p.rule_kind, threshold: p.rule_threshold ?? 0, scale: p.rule_scale, weight: p.rule_weight, note: p.rule_note ?? '' } : null,
      note: p.note,
    })),
    conditions: reqs.filter((r) => r.kind === 'condition').map((r) => localized(r.text_i18n, lang)),
    documents: reqs.filter((r) => r.kind === 'document').map((r) => localized(r.text_i18n, lang)),
    notes, schools, changelog,
    stats: stats.map((s) => ({ metric: s.metric, value: s.value, max: s.value_max, approx: s.approx === 1, year: s.year, note: s.note })),
    criteria, sources, bases, fees: fees.map((f) => ({ amount: f.fee_amount, currency: f.fee_currency, year: f.year })),
    programCount, docCount, methodCount, families: famNames.map((f) => ({ code: f.code, name: localized(f.name_i18n, lang) })),
  };
}

async function baseCodesOf(db: SQLiteDatabase, examId: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ base_code: string }>(
    `SELECT DISTINCT base_code FROM ex_base_links
     WHERE exam_id = ? OR family_code IN (SELECT family_code FROM ex_exam_families WHERE exam_id = ?)
     UNION SELECT DISTINCT x.base_code FROM ex_paper_ext x JOIN exam_papers p ON p.id = x.paper_id WHERE p.exam_id = ? AND x.base_code IS NOT NULL
     ORDER BY 1`, [examId, examId, examId]);
  return rows.map((r) => r.base_code);
}

// ---------------- Choix multiples et socles ----------------
export async function listChoices(db: SQLiteDatabase): Promise<string[]> {
  const userId = await currentUserId(db);
  if (!userId) return [];
  const rows = await db.getAllAsync<{ exam_id: string }>('SELECT exam_id FROM b1_choices WHERE user_id = ? ORDER BY created_at, rowid', [userId]);
  return rows.map((r) => r.exam_id);
}

export async function setChoice(db: SQLiteDatabase, examId: string, on: boolean): Promise<void> {
  const userId = await currentUserId(db);
  if (!userId) throw new Error('no_user');
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    if (on) {
      await db.runAsync('INSERT OR IGNORE INTO b1_choices (user_id, exam_id, created_at) VALUES (?, ?, ?)', [userId, examId, now]);
      await enqueueChange(db, 'b1_choices', `${userId}:${examId}`, 'upsert', { user_id: userId, exam_id: examId, created_at: now, updated_at: now }, now);
    } else {
      await db.runAsync('DELETE FROM b1_choices WHERE user_id = ? AND exam_id = ?', [userId, examId]);
      await enqueueChange(db, 'b1_choices', `${userId}:${examId}`, 'delete', null, now);
    }
  });
}

export async function loadSelectedExams(db: SQLiteDatabase, examIds: string[]): Promise<SelectedExam[]> {
  const out: SelectedExam[] = [];
  for (const id of examIds) {
    const papers = await db.getAllAsync<{ coefficient: number; base_code: string | null }>(
      'SELECT p.coefficient, x.base_code FROM exam_papers p LEFT JOIN ex_paper_ext x ON x.paper_id = p.id WHERE p.exam_id = ?', [id]);
    const links = await db.getAllAsync<{ base_code: string; scope: string }>(
      `SELECT base_code, scope FROM ex_base_links WHERE exam_id = ? OR family_code IN (SELECT family_code FROM ex_exam_families WHERE exam_id = ?)`, [id, id]);
    out.push({
      examId: id,
      papers: papers.map((p) => ({ coef: p.coefficient, base: p.base_code })),
      links: links.map((l) => ({ base: l.base_code, scope: l.scope as 'full' | 'partial' })),
    });
  }
  return out;
}

export type BaseInfo = { code: string; name: string; content: string; covers: string };
export async function loadBases(db: SQLiteDatabase, lang: Lang): Promise<BaseInfo[]> {
  const rows = await db.getAllAsync<{ code: string; name_i18n: string; content_text: string | null; covers_text: string | null }>('SELECT code, name_i18n, content_text, covers_text FROM ex_bases ORDER BY position');
  return rows.map((r) => ({ code: r.code, name: localized(r.name_i18n, lang), content: r.content_text ?? '', covers: r.covers_text ?? '' }));
}

export type FamilyInfo = { code: string; name: string; papers: string };
export async function loadFamilies(db: SQLiteDatabase, lang: Lang): Promise<FamilyInfo[]> {
  const rows = await db.getAllAsync<{ code: string; name_i18n: string; papers_text: string | null }>('SELECT code, name_i18n, papers_text FROM ex_families ORDER BY position');
  return rows.map((r) => ({ code: r.code, name: localized(r.name_i18n, lang), papers: r.papers_text ?? '' }));
}

export type MatrixData = { families: string[]; rows: { code: string; name: string; cells: Record<string, 'central' | 'partial'> }[] };
export async function loadMatrix(db: SQLiteDatabase, lang: Lang): Promise<MatrixData> {
  const fams = await db.getAllAsync<{ code: string }>('SELECT code FROM ex_families ORDER BY position');
  const matters = await db.getAllAsync<{ code: string; name_i18n: string }>('SELECT code, name_i18n FROM ex_matters ORDER BY position');
  const cells = await db.getAllAsync<{ matter_code: string; family_code: string; level: string }>('SELECT matter_code, family_code, level FROM ex_family_matters');
  return {
    families: fams.map((f) => f.code),
    rows: matters.map((m) => ({
      code: m.code, name: localized(m.name_i18n, lang),
      cells: Object.fromEntries(cells.filter((c) => c.matter_code === m.code).map((c) => [c.family_code, c.level as 'central' | 'partial'])),
    })),
  };
}

// ---------------- Comparateur ----------------
export async function loadCompareInputs(db: SQLiteDatabase, ids: string[], lang: Lang, today: string = todayLocal()): Promise<CompareInput[]> {
  const rows = await loadExamRows(db, lang, today);
  const out: CompareInput[] = [];
  for (const id of ids) {
    const row = rows.find((r) => r.id === id);
    if (!row) continue;
    const papers = await db.getAllAsync<{ coefficient: number; duration_min: number | null; eliminatory: number }>('SELECT coefficient, duration_min, eliminatory FROM exam_papers WHERE exam_id = ?', [id]);
    const fee = await db.getFirstAsync<{ fee_amount: number; fee_currency: string | null }>('SELECT fee_amount, fee_currency FROM exam_editions WHERE exam_id = ? AND fee_amount IS NOT NULL ORDER BY year DESC', [id]);
    const stats = await db.getAllAsync<{ metric: string; value: number; value_max: number | null }>('SELECT metric, value, value_max FROM ex_stats WHERE exam_id = ? ORDER BY id', [id]);
    out.push({
      examId: id, name: row.name, levels: row.levels, levelText: row.levelText, pop: row.pop, rel: row.rel, families: row.families,
      bases: await baseCodesOf(db, id),
      papers: papers.map((p) => ({ coef: p.coefficient, durationMin: p.duration_min, eliminatory: p.eliminatory === 1 })),
      feeAmount: fee?.fee_amount ?? null, feeCurrency: fee?.fee_currency ?? null,
      places: stats.filter((s) => s.metric === 'places').map((s) => ({ value: s.value, max: s.value_max })),
      candidates: stats.find((s) => s.metric === 'candidates')?.value ?? null,
      nextDate: row.nextDate, verified: row.verified,
    });
  }
  return out;
}

// ---------------- Rappels et notifications (dans l'application) ----------------
export async function remindersEnabled(db: SQLiteDatabase): Promise<boolean> {
  const userId = await currentUserId(db);
  if (!userId) return false;
  const r = await db.getFirstAsync<{ enabled: number }>('SELECT enabled FROM reminders WHERE id = ?', [`b1_rem_${userId}`]);
  return r ? r.enabled === 1 : true;
}

export async function setRemindersEnabled(db: SQLiteDatabase, on: boolean): Promise<void> {
  const userId = await currentUserId(db);
  if (!userId) throw new Error('no_user');
  await db.runAsync(
    `INSERT INTO reminders (id, user_id, kind, hour, minute, days_mask, enabled) VALUES (?, ?, 'exam_deadlines', 8, 0, 127, ?)
     ON CONFLICT(id) DO UPDATE SET enabled = excluded.enabled`, [`b1_rem_${userId}`, userId, on ? 1 : 0]);
}

/** Crée dans `notifications` les rappels du jour pour les concours suivis (alerte) ou choisis. Idempotent. */
export async function generateDueNotifications(db: SQLiteDatabase, today: string = todayLocal()): Promise<number> {
  const userId = await currentUserId(db);
  if (!userId || !(await remindersEnabled(db))) return 0;
  const ids = await db.getAllAsync<{ exam_id: string }>(
    `SELECT exam_id FROM exam_alerts WHERE user_id = ? UNION SELECT exam_id FROM b1_choices WHERE user_id = ?
     UNION SELECT exam_id FROM user_goals WHERE user_id = ? AND status IN ('active','paused')`, [userId, userId, userId]);
  const watched = ids.map((r) => r.exam_id);
  if (watched.length === 0) return 0;
  const events = await loadCalendarEvents(db, watched);
  const due = dueReminders(events, today);
  let created = 0;
  for (const d of due) {
    const nid = `b1n_${userId}_${d.key}`;
    const exam = await db.getFirstAsync<{ name_i18n: string }>('SELECT name_i18n FROM exams WHERE id = ?', [d.examId]);
    const title = exam ? localized(exam.name_i18n, 'fr') : d.examId;
    const r = await db.runAsync(
      `INSERT OR IGNORE INTO notifications (id, user_id, kind, title, body, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nid, userId, d.estimate ? 'exam_estimate' : 'exam_deadline', title, `${d.kind}|${d.date}|${d.offset}`,
        JSON.stringify({ examId: d.examId, kind: d.kind, date: d.date, offset: d.offset, estimate: d.estimate }), Date.now()]);
    created += r.changes;
  }
  return created;
}

// ---------------- Suivi des mises à jour de dates ----------------
export type DateChange = {
  id: string; examId: string; examName: string; kind: string; change: 'changed' | 'added' | 'removed';
  oldStart: string | null; oldEnd: string | null; newStart: string | null; newEnd: string | null; changedAt: number;
};

export async function recentChanges(db: SQLiteDatabase, lang: Lang, opts: { since?: number; examIds?: string[] } = {}): Promise<DateChange[]> {
  const rows = await db.getAllAsync<{
    id: string; exam_id: string; name_i18n: string; event_kind: string; change: string; old_start: string | null; old_end: string | null;
    new_start: string | null; new_end: string | null; changed_at: number;
  }>(
    `SELECT c.id, c.exam_id, e.name_i18n, c.event_kind, c.change, c.old_start, c.old_end, c.new_start, c.new_end, c.changed_at
     FROM ex_date_changes c JOIN exams e ON e.id = c.exam_id WHERE c.changed_at > ? ORDER BY c.changed_at DESC`, [opts.since ?? 0]);
  const set = opts.examIds ? new Set(opts.examIds) : null;
  return rows.filter((r) => !set || set.has(r.exam_id)).map((r) => ({
    id: r.id, examId: r.exam_id, examName: localized(r.name_i18n, lang), kind: r.event_kind, change: r.change as DateChange['change'],
    oldStart: r.old_start, oldEnd: r.old_end, newStart: r.new_start, newEnd: r.new_end, changedAt: r.changed_at,
  }));
}

export async function lastSeen(db: SQLiteDatabase): Promise<number> {
  const userId = await currentUserId(db);
  if (!userId) return 0;
  const r = await db.getFirstAsync<{ m: number | null }>('SELECT MAX(seen_at) m FROM b1_seen WHERE user_id = ?', [userId]);
  return r?.m ?? 0;
}

export async function markUpdatesSeen(db: SQLiteDatabase, examIds: string[], now: number = Date.now()): Promise<void> {
  const userId = await currentUserId(db);
  if (!userId) return;
  for (const id of examIds) {
    await db.runAsync(
      'INSERT INTO b1_seen (user_id, exam_id, seen_at) VALUES (?, ?, ?) ON CONFLICT(user_id, exam_id) DO UPDATE SET seen_at = excluded.seen_at', [userId, id, now]);
  }
}

// ---------------- Signalement ----------------
export async function submitReport(db: SQLiteDatabase, transport: ReportTransport, draft: ReportDraft, examId: string | null): Promise<{ id: string; simulated: boolean }> {
  const err = validateReport(draft);
  if (err) throw new Error(err);
  const userId = await currentUserId(db);
  if (!userId) throw new Error('no_user');
  const now = Date.now();
  const id = newId('rep');
  await db.runAsync(
    `INSERT INTO b1_reports (id, user_id, exam_id, kind, field, message, link, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
    [id, userId, examId, draft.kind, draft.field ?? null, draft.message.trim(), draft.link?.trim() || null, now, now]);
  try {
    const receipt = await transport.submit({
      id, examId, kind: draft.kind, field: draft.field ?? null, message: draft.message.trim(), link: draft.link?.trim() || null, createdAt: now,
    });
    await db.runAsync("UPDATE b1_reports SET status = 'sent', updated_at = ? WHERE id = ?", [Date.now(), id]);
    return { id, simulated: receipt.simulated };
  } catch {
    // hors-ligne ou serveur absent : le signalement reste « open » et sera renvoyé par la synchronisation
    await enqueueChange(db, 'b1_reports', id, 'upsert', {
      id, user_id: userId, exam_id: examId, kind: draft.kind, field: draft.field ?? null, message: draft.message.trim(), link: draft.link?.trim() || null,
      created_at: now, updated_at: now,
    }, now);
    return { id, simulated: false };
  }
}

export async function listReports(db: SQLiteDatabase): Promise<{ id: string; examId: string | null; kind: string; status: string; message: string; createdAt: number }[]> {
  const userId = await currentUserId(db);
  if (!userId) return [];
  const rows = await db.getAllAsync<{ id: string; exam_id: string | null; kind: string; status: string; message: string | null; created_at: number }>(
    'SELECT id, exam_id, kind, status, message, created_at FROM b1_reports WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  return rows.map((r) => ({ id: r.id, examId: r.exam_id, kind: r.kind, status: r.status, message: r.message ?? '', createdAt: r.created_at }));
}

// ---------------- Checklist du dossier et jour J ----------------
export async function loadChecklist(db: SQLiteDatabase, examId: string, documents: string[]): Promise<{ key: string; label: string; done: boolean }[]> {
  const userId = await currentUserId(db);
  if (!userId) return [];
  const now = Date.now();
  for (let i = 0; i < documents.length; i += 1) {
    await db.runAsync(
      `INSERT INTO b1_checklist (user_id, exam_id, item_key, label, done, position, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(user_id, exam_id, item_key) DO UPDATE SET label = excluded.label, position = excluded.position`,
      [userId, examId, `doc${i}`, documents[i], i, now]);
  }
  const rows = await db.getAllAsync<{ item_key: string; label: string; done: number }>(
    'SELECT item_key, label, done FROM b1_checklist WHERE user_id = ? AND exam_id = ? ORDER BY position', [userId, examId]);
  return rows.map((r) => ({ key: r.item_key, label: r.label, done: r.done === 1 }));
}

export async function setChecklistDone(db: SQLiteDatabase, examId: string, key: string, done: boolean): Promise<void> {
  const userId = await currentUserId(db);
  if (!userId) throw new Error('no_user');
  const now = Date.now();
  await db.runAsync('UPDATE b1_checklist SET done = ?, updated_at = ? WHERE user_id = ? AND exam_id = ? AND item_key = ?', [done ? 1 : 0, now, userId, examId, key]);
  await enqueueChange(db, 'b1_checklist', `${userId}:${examId}:${key}`, 'upsert', { user_id: userId, exam_id: examId, item_key: key, done: done ? 1 : 0, updated_at: now }, now);
}

export type DayJ = { center: string; address: string; notes: string };
export async function loadDayJ(db: SQLiteDatabase, examId: string): Promise<DayJ> {
  const userId = await currentUserId(db);
  const r = userId ? await db.getFirstAsync<{ center: string | null; address: string | null; notes: string | null }>('SELECT center, address, notes FROM b1_dayj WHERE user_id = ? AND exam_id = ?', [userId, examId]) : null;
  return { center: r?.center ?? '', address: r?.address ?? '', notes: r?.notes ?? '' };
}
export async function saveDayJ(db: SQLiteDatabase, examId: string, value: DayJ): Promise<void> {
  const userId = await currentUserId(db);
  if (!userId) throw new Error('no_user');
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO b1_dayj (user_id, exam_id, center, address, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, exam_id) DO UPDATE SET center = excluded.center, address = excluded.address, notes = excluded.notes, updated_at = excluded.updated_at`,
    [userId, examId, value.center.trim().slice(0, 120), value.address.trim().slice(0, 200), value.notes.trim().slice(0, 600), now]);
  await enqueueChange(db, 'b1_dayj', `${userId}:${examId}`, 'upsert', { user_id: userId, exam_id: examId, ...value, updated_at: now }, now);
}

// ---------------- Programme, méthodes, annales, sources ----------------
export type ProgramSection = { topicId: string; name: string; items: string[]; paperKeys: string[]; subject: string };
export async function loadProgram(db: SQLiteDatabase, examId: string, lang: Lang): Promise<ProgramSection[]> {
  const rows = await db.getAllAsync<{ topic_id: string; name_i18n: string; summary_i18n: string | null; paper_keys: string | null; code: string }>(
    `SELECT s.topic_id, t.name_i18n, t.summary_i18n, s.paper_keys, sub.code FROM ex_program_sections s
     JOIN topics t ON t.id = s.topic_id JOIN subjects sub ON sub.id = t.subject_id WHERE s.exam_id = ? ORDER BY s.position`, [examId]);
  return rows.map((r) => ({
    topicId: r.topic_id, name: localized(r.name_i18n, lang), items: localized(r.summary_i18n, lang).split('\n').filter(Boolean),
    paperKeys: (r.paper_keys ?? '').split(',').filter(Boolean), subject: r.code,
  }));
}

export type MethodCardRow = { id: string; paperKey: string | null; title: string; points: string[]; source: string };
export async function loadMethods(db: SQLiteDatabase, examId: string): Promise<MethodCardRow[]> {
  const rows = await db.getAllAsync<{ id: string; paper_key: string | null; title: string; points: string; source: string | null }>(
    'SELECT id, paper_key, title, points, source FROM ex_methods WHERE exam_id = ? ORDER BY position', [examId]);
  return rows.map((r) => ({ id: r.id, paperKey: r.paper_key, title: r.title, points: JSON.parse(r.points) as string[], source: r.source ?? '' }));
}

export type DocRow = { id: string; year: number; paperKey: string | null; kind: string; title: string; sourceName: string; pages: string; url: string; sizeBytes: number | null; downloaded: boolean };
export async function loadDocs(db: SQLiteDatabase, examId: string): Promise<DocRow[]> {
  const rows = await db.getAllAsync<{ id: string; year: number; paper_key: string | null; kind: string; title: string; source_name: string | null; pages: string | null; url: string; size_bytes: number | null }>(
    'SELECT id, year, paper_key, kind, title, source_name, pages, url, size_bytes FROM ex_docs WHERE exam_id = ? ORDER BY year DESC, kind, id', [examId]);
  return rows.map((r) => ({
    id: r.id, year: r.year, paperKey: r.paper_key, kind: r.kind, title: r.title, sourceName: r.source_name ?? '', pages: r.pages ?? '',
    url: r.url, sizeBytes: r.size_bytes, downloaded: false,
  }));
}

export type SourceRow = { id: string; iso2: string | null; label: string; domain: string | null };
export async function loadSources(db: SQLiteDatabase): Promise<SourceRow[]> {
  return (await db.getAllAsync<{ id: string; iso2: string | null; label: string; domain: string | null }>('SELECT id, iso2, label, domain FROM ex_sources ORDER BY COALESCE(iso2, \'\'), label'));
}
export async function officialDomains(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ domain: string }>('SELECT domain FROM ex_sources WHERE domain IS NOT NULL');
  const ex = await db.getAllAsync<{ official_site: string }>('SELECT official_site FROM exams WHERE official_site IS NOT NULL');
  const set = new Set<string>(rows.map((r) => r.domain));
  for (const e of ex) set.add(e.official_site.replace(/^https?:\/\//, '').replace(/\/+$/, ''));
  return [...set];
}

// ---------------- Intégrité (section 19) ----------------
export async function charterStatus(db: SQLiteDatabase): Promise<{ version: string | null; acceptedAt: number | null }> {
  const userId = await currentUserId(db);
  if (!userId) return { version: null, acceptedAt: null };
  const r = await db.getFirstAsync<{ version: string; accepted_at: number }>('SELECT version, accepted_at FROM b1_charter WHERE user_id = ?', [userId]);
  return { version: r?.version ?? null, acceptedAt: r?.accepted_at ?? null };
}
export async function acceptCharter(db: SQLiteDatabase): Promise<void> {
  const userId = await currentUserId(db);
  if (!userId) throw new Error('no_user');
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO b1_charter (user_id, version, accepted_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET version = excluded.version, accepted_at = excluded.accepted_at',
    [userId, CHARTER_VERSION, now]);
  await setSetting(db, `b1_integrity_shown_${userId}`, String(now));
}
export async function lastReminderShown(db: SQLiteDatabase): Promise<number | null> {
  const userId = await currentUserId(db);
  if (!userId) return null;
  const v = await getSetting(db, `b1_integrity_shown_${userId}`);
  return v ? Number(v) : null;
}
export async function markReminderShown(db: SQLiteDatabase, now: number = Date.now()): Promise<void> {
  const userId = await currentUserId(db);
  if (userId) await setSetting(db, `b1_integrity_shown_${userId}`, String(now));
}

export async function recordIntegrityEvent(db: SQLiteDatabase, kind: string, severity: 'info' | 'warning', ref: string | null, detail: unknown, now: number = Date.now()): Promise<void> {
  const userId = await currentUserId(db);
  if (!userId) return;
  await db.runAsync(
    'INSERT INTO b1_integrity_events (id, user_id, kind, severity, ref, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [newId('ie'), userId, kind, severity, ref, JSON.stringify(detail ?? null), now]);
}

/** Consomme un contenu à usage unique. Retourne false s'il l'a déjà été (le contenu ne doit plus s'afficher). */
export async function consumeSingleUse(db: SQLiteDatabase, kind: string, id: string, now: number = Date.now()): Promise<boolean> {
  const userId = await currentUserId(db);
  if (!userId) throw new Error('no_user');
  const key = singleUseKey(kind, id);
  const r = await db.runAsync('INSERT OR IGNORE INTO b1_single_use (user_id, content_key, consumed_at) VALUES (?, ?, ?)', [userId, key, now]);
  if (r.changes === 0) return false;
  const times = await db.getAllAsync<{ consumed_at: number }>('SELECT consumed_at FROM b1_single_use WHERE user_id = ?', [userId]);
  const burst = detectBurst(times.map((t) => t.consumed_at));
  if (burst) await recordIntegrityEvent(db, burst.code, 'warning', key, burst, now);
  return true;
}
export async function isSingleUseConsumed(db: SQLiteDatabase, kind: string, id: string): Promise<boolean> {
  const userId = await currentUserId(db);
  if (!userId) return false;
  const r = await db.getFirstAsync<{ c: string }>('SELECT content_key c FROM b1_single_use WHERE user_id = ? AND content_key = ?', [userId, singleUseKey(kind, id)]);
  return r !== null;
}

/** Analyse une tentative terminée (tables attempts / attempt_answers) : enregistre des indices, jamais une sanction. */
export async function scanAttempt(db: SQLiteDatabase, attemptId: string): Promise<Anomaly[]> {
  const rows = await db.getAllAsync<{ time_ms: number | null; answer: string | null; is_correct: number | null }>(
    'SELECT time_ms, answer, is_correct FROM attempt_answers WHERE attempt_id = ? ORDER BY answered_at', [attemptId]);
  const samples: AnswerSample[] = rows.map((r) => ({ timeMs: r.time_ms, answer: r.answer, correct: r.is_correct === null ? null : r.is_correct === 1 }));
  const found = detectAnomalies(samples);
  for (const a of found) await recordIntegrityEvent(db, a.code, 'warning', attemptId, a);
  return found;
}

export async function listIntegrityEvents(db: SQLiteDatabase, limit: number = 30): Promise<{ id: string; kind: string; severity: string; ref: string | null; createdAt: number }[]> {
  const userId = await currentUserId(db);
  if (!userId) return [];
  const rows = await db.getAllAsync<{ id: string; kind: string; severity: string; ref: string | null; created_at: number }>(
    'SELECT id, kind, severity, ref, created_at FROM b1_integrity_events WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId, limit]);
  return rows.map((r) => ({ id: r.id, kind: r.kind, severity: r.severity, ref: r.ref, createdAt: r.created_at }));
}

export async function loadAlerts(db: SQLiteDatabase, lang: Lang): Promise<{ id: string; kind: string; title: string; body: string; source: string; verified: boolean }[]> {
  const rows = await db.getAllAsync<{ id: string; kind: string; title_i18n: string; body_i18n: string; source_label: string | null; verified: number }>(
    'SELECT id, kind, title_i18n, body_i18n, source_label, verified FROM b1_alerts ORDER BY published_at DESC');
  return rows.map((r) => ({ id: r.id, kind: r.kind, title: localized(r.title_i18n, lang), body: localized(r.body_i18n, lang), source: r.source_label ?? '', verified: r.verified === 1 }));
}

export { setExamAlert, buildCalendar };

export type CountryOption = { iso2: string; name: string };
export async function loadCountryOptions(db: SQLiteDatabase, lang: Lang): Promise<CountryOption[]> {
  const rows = await db.getAllAsync<{ iso2: string; name_i18n: string }>("SELECT iso2, name_i18n FROM countries WHERE active = 1 AND iso2 != 'ZZ'");
  return rows.map((r) => ({ iso2: r.iso2, name: localized(r.name_i18n, lang) })).sort((a, b) => a.name.localeCompare(b.name, lang));
}
export async function residenceCountry(db: SQLiteDatabase): Promise<string | null> {
  const userId = await currentUserId(db);
  const row = userId ? await db.getFirstAsync<{ iso2: string }>('SELECT c.iso2 FROM users u JOIN countries c ON c.id = u.country_id WHERE u.id = ?', [userId]) : null;
  if (row) return row.iso2;
  const sel = await getSetting(db, 'selected_country');
  return sel ? sel.replace(/^c_/, '') : null;
}
