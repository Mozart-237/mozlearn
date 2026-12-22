// Lot b1 : données de départ du catalogue 2 (idempotentes, version propre au module : voir db/modules/wp_b1.ts).
// Les données du recensement sont réelles mais verified = 0 (jamais écrasé ici). Si une date change entre deux
// versions du seed, le changement est consigné dans ex_date_changes (suivi des mises à jour).
import type { SQLiteDatabase } from 'expo-sqlite';
import type { I18n } from '../../data/types';
import { EXAMS_EXT } from '../../data/seed/b1_exams_ext';
import { EXAMS_NAT } from '../../data/seed/b1_exams_nat';
import {
  B1_CHECKED_ON, B1_SOURCE_LABEL, BASES, BASE_LINKS, EXAM_SOURCES, FAMILIES, MATRIX, MATTERS, SOURCES,
} from '../../data/seed/b1_ref';
import { ISE_DETAILS, ISE_SOURCE, PROGRAMS, SCHOOLS, type ExamDetail } from '../../data/seed/b1_ise';
import { METHOD_CARDS, METHOD_SOURCE } from '../../data/seed/b1_methods';
import { DOCS } from '../../data/seed/b1_docs';
import { countryIdOf, examIdOf, type ExamSeed, type SeedEvent } from './model';

export const B1_SEED_VERSION = 1;
export const ALL_EXAMS: ExamSeed[] = [...EXAMS_EXT, ...EXAMS_NAT];
/** pays existants du core ayant déjà des concours : leur fiche d'origine (nom, description) n'est pas écrasée */
const EXISTING_IDS = new Set(['e_CM_ENSPY', 'e_CM_ENSPD']);

export type B1Data = {
  exams: ExamSeed[];
  details: ExamDetail[];
};
export const DEFAULT_DATA: B1Data = { exams: ALL_EXAMS, details: ISE_DETAILS };

export const keyOf = (e: { iso: string; code: string }) => `${e.iso}:${e.code}`;
const j = (v: unknown) => JSON.stringify(v);

const DESCRIPTION: I18n = {
  fr: 'Fiche issue du recensement « Concours accessibles en Afrique » 2026-2027. Les dates sont à confirmer sur l’avis officiel ; ne paie jamais un intermédiaire.',
  en: 'Sheet taken from the “Exams accessible in Africa” 2026-2027 survey. Dates must be confirmed on the official notice; never pay an intermediary.',
  pt: 'Ficha do levantamento «Concursos acessíveis em África» 2026-2027. As datas devem ser confirmadas no aviso oficial; nunca pagues a um intermediário.',
  ar: 'بطاقة مأخوذة من حصر «المباريات المتاحة في إفريقيا» 2026-2027. يجب تأكيد المواعيد في الإعلان الرسمي، ولا تدفع أبدًا لوسيط.',
};

function yearOf(a: string): number {
  return Number(a.slice(0, 4));
}
function precisionOf(a: string): 'day' | 'month' {
  return a.length === 10 ? 'day' : 'month';
}

type EventRow = { id: string; kind: string; start: string; end: string | null; estimate: number; ev: SeedEvent; rel: string };

export function eventRows(examId: string, e: ExamSeed): EventRow[] {
  const out: EventRow[] = [];
  e.events.forEach((ev, i) => out.push({ id: `ev_${examId}_c${i}`, kind: ev.k, start: ev.a, end: ev.b ?? null, estimate: 0, ev, rel: e.rel }));
  e.est.forEach((ev, i) => out.push({ id: `ev_${examId}_e${i}`, kind: ev.k, start: ev.a, end: ev.b ?? null, estimate: 1, ev, rel: 'estimate' }));
  return out;
}

async function seedReference(db: SQLiteDatabase): Promise<void> {
  for (let i = 0; i < FAMILIES.length; i += 1) {
    const f = FAMILIES[i];
    await db.runAsync(
      `INSERT INTO ex_families (code, name_i18n, papers_text, position) VALUES (?, ?, ?, ?)
       ON CONFLICT(code) DO UPDATE SET name_i18n = excluded.name_i18n, papers_text = excluded.papers_text, position = excluded.position`,
      [f.code, j(f.name), f.papers, i],
    );
  }
  for (let i = 0; i < BASES.length; i += 1) {
    const b = BASES[i];
    await db.runAsync(
      `INSERT INTO ex_bases (code, name_i18n, content_text, covers_text, position) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(code) DO UPDATE SET name_i18n = excluded.name_i18n, content_text = excluded.content_text,
         covers_text = excluded.covers_text, position = excluded.position`,
      [b.code, j(b.name), b.content, b.covers, i],
    );
  }
  for (let i = 0; i < MATTERS.length; i += 1) {
    const m = MATTERS[i];
    await db.runAsync(
      `INSERT INTO ex_matters (code, name_i18n, position) VALUES (?, ?, ?)
       ON CONFLICT(code) DO UPDATE SET name_i18n = excluded.name_i18n, position = excluded.position`,
      [m.code, j(m.name), i],
    );
  }
  await db.runAsync('DELETE FROM ex_family_matters');
  for (const [matter, row] of Object.entries(MATRIX)) {
    for (const [fam, lvl] of Object.entries(row)) {
      await db.runAsync('INSERT INTO ex_family_matters (matter_code, family_code, level) VALUES (?, ?, ?)', [
        matter, fam, lvl === 'c' ? 'central' : 'partial',
      ]);
    }
  }
  for (const s of SOURCES) {
    await db.runAsync(
      `INSERT INTO ex_sources (id, iso2, label, domain) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET iso2 = excluded.iso2, label = excluded.label, domain = excluded.domain`,
      [s.id, s.iso ?? null, s.label, s.domain ?? null],
    );
  }
  for (const s of SCHOOLS) {
    await db.runAsync(
      `INSERT INTO ex_schools (code, name, city, iso2, website) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(code) DO UPDATE SET name = excluded.name, city = excluded.city, iso2 = excluded.iso2, website = excluded.website`,
      [s.code, s.name, s.city, s.iso, s.site],
    );
  }
}

async function seedExam(db: SQLiteDatabase, e: ExamSeed, now: number): Promise<string> {
  const id = examIdOf(e.iso, e.code);
  const site = e.sources && e.sources.length > 0 ? `https://${e.sources[0]}` : null;
  if (EXISTING_IDS.has(id)) {
    await db.runAsync('UPDATE exams SET official_site = COALESCE(?, official_site), updated_at = ? WHERE id = ?', [site, now, id]);
  } else {
    await db.runAsync(
      `INSERT INTO exams (id, country_id, code, name_i18n, category, institution, description_i18n, official_site, verified, active, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
       ON CONFLICT(id) DO UPDATE SET
         name_i18n = excluded.name_i18n, category = excluded.category, institution = excluded.institution,
         description_i18n = excluded.description_i18n,
         official_site = COALESCE(excluded.official_site, exams.official_site), updated_at = excluded.updated_at`,
      [id, countryIdOf(e.iso), e.code, j(e.name), e.category, e.org, j(DESCRIPTION), site, now],
    );
  }
  const seeAlso = e.seeAlso ? examIdOf(...(e.seeAlso.split(':') as [string, string])) : null;
  await db.runAsync(
    `INSERT INTO ex_ext (exam_id, section, kind, organizer, level_text, popularity, reliability, papers_text, cal_text, est_text,
       zone_text, eligibility_scope, sit_mode, source_label, last_checked, to_confirm, see_also_exam_id, note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
     ON CONFLICT(exam_id) DO UPDATE SET section = excluded.section, kind = excluded.kind, organizer = excluded.organizer,
       level_text = excluded.level_text, popularity = excluded.popularity, reliability = excluded.reliability,
       papers_text = excluded.papers_text, cal_text = excluded.cal_text, est_text = excluded.est_text, zone_text = excluded.zone_text,
       eligibility_scope = excluded.eligibility_scope, sit_mode = excluded.sit_mode, source_label = excluded.source_label,
       last_checked = excluded.last_checked, see_also_exam_id = excluded.see_also_exam_id, note = excluded.note,
       updated_at = excluded.updated_at`,
    [id, e.section, e.kind, e.org, e.levelTxt, e.pop, e.rel, e.papersTxt, e.cal26, e.est27, e.zone, e.scope, e.sit,
      B1_SOURCE_LABEL, B1_CHECKED_ON, seeAlso, e.note ?? null, now],
  );
  // listes dérivées : remplacées à chaque version du seed
  for (const t of ['ex_exam_families', 'ex_exam_levels', 'ex_exam_countries', 'ex_stats', 'ex_criteria', 'ex_exam_sources']) {
    await db.runAsync(`DELETE FROM ${t} WHERE exam_id = ?`, [id]);
  }
  for (let i = 0; i < e.families.length; i += 1) {
    await db.runAsync('INSERT INTO ex_exam_families (exam_id, family_code, position) VALUES (?, ?, ?)', [id, e.families[i], i]);
  }
  for (const l of e.levels) await db.runAsync('INSERT INTO ex_exam_levels (exam_id, level) VALUES (?, ?)', [id, l]);
  for (const iso of e.eligible ?? []) {
    await db.runAsync('INSERT OR IGNORE INTO ex_exam_countries (exam_id, iso2, role, basis) VALUES (?, ?, ?, ?)', [id, iso, 'eligible', e.eligibleBasis ?? 'listed']);
  }
  for (const iso of e.sitIso ?? []) {
    await db.runAsync('INSERT OR IGNORE INTO ex_exam_countries (exam_id, iso2, role, basis) VALUES (?, ?, ?, ?)', [id, iso, 'sit', 'listed']);
  }
  if (e.iso !== 'INT') {
    await db.runAsync('INSERT OR IGNORE INTO ex_exam_countries (exam_id, iso2, role, basis) VALUES (?, ?, ?, ?)', [id, e.iso, 'host', 'listed']);
  }
  const stats = e.stats ?? [];
  for (let i = 0; i < stats.length; i += 1) {
    const s = stats[i];
    await db.runAsync(
      'INSERT INTO ex_stats (id, exam_id, metric, value, value_max, approx, year, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [`st_${id}_${i}`, id, s.metric, s.value, s.max ?? null, s.approx ? 1 : 0, s.year ?? null, s.note ?? null],
    );
  }
  const crit = e.criteria ?? [];
  for (let i = 0; i < crit.length; i += 1) {
    await db.runAsync('INSERT INTO ex_criteria (id, exam_id, kind, value) VALUES (?, ?, ?, ?)', [`cr_${id}_${i}`, id, crit[i].kind, crit[i].value]);
  }
  for (const sid of EXAM_SOURCES[keyOf(e)] ?? []) {
    await db.runAsync('INSERT OR IGNORE INTO ex_exam_sources (exam_id, source_id) VALUES (?, ?)', [id, sid]);
  }
  await seedEvents(db, id, e, now);
  await seedEditions(db, id, e, now);
  return id;
}

async function seedEvents(db: SQLiteDatabase, examId: string, e: ExamSeed, now: number): Promise<void> {
  const existing = await db.getAllAsync<{ id: string; kind: string; date_start: string; date_end: string | null }>(
    'SELECT id, kind, date_start, date_end FROM ex_events WHERE exam_id = ?', [examId],
  );
  const known = new Map(existing.map((r) => [r.id, r]));
  const hadEvents = existing.length > 0;
  const rows = eventRows(examId, e);
  for (const r of rows) {
    const old = known.get(r.id);
    if (hadEvents && !old) {
      await logChange(db, examId, r.id, r.kind, 'added', null, null, r.start, r.end, now);
    } else if (old && (old.date_start !== r.start || (old.date_end ?? null) !== r.end || old.kind !== r.kind)) {
      await logChange(db, examId, r.id, r.kind, 'changed', old.date_start, old.date_end, r.start, r.end, now);
    }
    known.delete(r.id);
    await db.runAsync(
      `INSERT INTO ex_events (id, exam_id, year, kind, date_start, date_end, precision, reliability, estimate, approx, label, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET year = excluded.year, kind = excluded.kind, date_start = excluded.date_start,
         date_end = excluded.date_end, precision = excluded.precision, reliability = excluded.reliability,
         estimate = excluded.estimate, approx = excluded.approx, label = excluded.label, updated_at = excluded.updated_at`,
      [r.id, examId, yearOf(r.start), r.kind, r.start, r.end, precisionOf(r.start), r.rel, r.estimate, r.ev.approx ? 1 : 0, r.ev.l ?? null, now],
    );
  }
  for (const [id, old] of known) {
    await logChange(db, examId, id, old.kind, 'removed', old.date_start, old.date_end, null, null, now);
    await db.runAsync('DELETE FROM ex_events WHERE id = ?', [id]);
  }
}

async function logChange(
  db: SQLiteDatabase, examId: string, eventId: string, kind: string, change: string,
  os: string | null, oe: string | null, ns: string | null, ne: string | null, now: number,
): Promise<void> {
  await db.runAsync(
    `INSERT OR IGNORE INTO ex_date_changes (id, exam_id, event_id, event_kind, change, old_start, old_end, new_start, new_end, source, changed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [`chg_${eventId}_${now}`, examId, eventId, kind, change, os, oe, ns, ne, B1_SOURCE_LABEL, now],
  );
}

/** exam_editions : alimenté avec les dates au JOUR connues ; les mois approximatifs restent dans ex_events. */
async function seedEditions(db: SQLiteDatabase, examId: string, e: ExamSeed, now: number): Promise<void> {
  const byYear = new Map<number, { open: string[]; close: string[]; exam: string[] }>();
  const slot = (y: number) => {
    if (!byYear.has(y)) byYear.set(y, { open: [], close: [], exam: [] });
    return byYear.get(y)!;
  };
  for (const ev of e.events) {
    if (ev.a.length !== 10) continue;
    const s = slot(yearOf(ev.a));
    if (ev.k === 'reg_open') s.open.push(ev.a);
    else if (ev.k === 'reg_close') s.close.push(ev.a);
    else if (ev.k === 'exam') s.exam.push(ev.a);
  }
  for (const ev of e.est) slot(yearOf(ev.a));
  const today = new Date(now).toISOString().slice(0, 10);
  for (const [year, s] of byYear) {
    const open = s.open.sort()[0] ?? null;
    const close = s.close.sort().slice(-1)[0] ?? null;
    const exam = s.exam.sort()[0] ?? null;
    const fee = year === 2026 ? e.fee : undefined;
    const status = exam && exam < today ? 'done' : 'planned';
    await db.runAsync(
      `INSERT INTO exam_editions (id, exam_id, year, registration_open, registration_close, exam_date, fee_amount, fee_currency, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET registration_open = excluded.registration_open, registration_close = excluded.registration_close,
         exam_date = excluded.exam_date, fee_amount = excluded.fee_amount, fee_currency = excluded.fee_currency,
         status = excluded.status, updated_at = excluded.updated_at`,
      [`ed_${examId}_${year}`, examId, year, open, close, exam, fee?.amount ?? null, fee?.currency ?? null, status, now],
    );
  }
}

async function seedDetail(db: SQLiteDatabase, d: ExamDetail, now: number): Promise<void> {
  const [iso, code] = d.key.split(':');
  const examId = examIdOf(iso, code);
  const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM exams WHERE id = ?', [examId]);
  if (!exists) return;
  for (let i = 0; i < d.papers.length; i += 1) {
    const p = d.papers[i];
    const pid = `p_${examId}_${p.key}`;
    await db.runAsync(
      `INSERT INTO exam_papers (id, exam_id, subject_id, name_i18n, coefficient, duration_min, format, max_score, negative_marking, eliminatory, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET subject_id = excluded.subject_id, name_i18n = excluded.name_i18n, coefficient = excluded.coefficient,
         duration_min = excluded.duration_min, format = excluded.format, max_score = excluded.max_score,
         negative_marking = excluded.negative_marking, eliminatory = excluded.eliminatory, updated_at = excluded.updated_at`,
      [pid, examId, `s_${p.subject}`, j({ fr: p.name }), p.coef, p.durationMin, p.format, p.maxScore ?? 20, p.negative ?? 0, p.eliminatory ? 1 : 0, now],
    );
    await db.runAsync(
      `INSERT INTO ex_paper_ext (paper_id, paper_key, base_code, questions, scale_known, rule_kind, rule_threshold, rule_scale, rule_weight, rule_note, note, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(paper_id) DO UPDATE SET paper_key = excluded.paper_key, base_code = excluded.base_code, questions = excluded.questions,
         scale_known = excluded.scale_known, rule_kind = excluded.rule_kind, rule_threshold = excluded.rule_threshold,
         rule_scale = excluded.rule_scale, rule_weight = excluded.rule_weight, rule_note = excluded.rule_note,
         note = excluded.note, position = excluded.position`,
      [pid, p.key, p.base, p.questions ?? null, p.maxScore ? 1 : 0, p.rule?.kind ?? null, p.rule?.threshold ?? null,
        p.rule?.scale ?? null, p.rule?.weight ?? null, p.rule?.note ?? null, p.note ?? null, i],
    );
  }
  await db.runAsync("DELETE FROM exam_requirements WHERE exam_id = ? AND id LIKE 'r_b1_%'", [examId]);
  const reqs: [string, string][] = [...d.conditions.map((t) => ['condition', t] as [string, string]), ...d.documents.map((t) => ['document', t] as [string, string])];
  for (let i = 0; i < reqs.length; i += 1) {
    await db.runAsync(
      'INSERT INTO exam_requirements (id, exam_id, kind, text_i18n, position, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [`r_b1_${examId}_${i}`, examId, reqs[i][0], j({ fr: reqs[i][1] }), i, now],
    );
  }
  await db.runAsync('DELETE FROM ex_notes WHERE exam_id = ?', [examId]);
  for (let i = 0; i < d.notes.length; i += 1) {
    await db.runAsync('INSERT INTO ex_notes (id, exam_id, kind, text, position) VALUES (?, ?, ?, ?, ?)', [`n_${examId}_${i}`, examId, d.notes[i].kind, d.notes[i].text, i]);
  }
  await db.runAsync('DELETE FROM ex_exam_schools WHERE exam_id = ?', [examId]);
  for (const s of d.schools) {
    await db.runAsync('INSERT INTO ex_exam_schools (exam_id, school_code, recruits) VALUES (?, ?, ?)', [examId, s.code, s.recruits]);
  }
  await db.runAsync('DELETE FROM ex_changelog WHERE exam_id = ?', [examId]);
  for (let i = 0; i < d.changes.length; i += 1) {
    await db.runAsync('INSERT INTO ex_changelog (id, exam_id, year, text, source) VALUES (?, ?, ?, ?, ?)', [`cl_${examId}_${i}`, examId, d.changes[i].year, d.changes[i].text, ISE_SOURCE]);
  }
}

async function seedPrograms(db: SQLiteDatabase, now: number): Promise<void> {
  for (const [key, prog] of Object.entries(PROGRAMS)) {
    const [iso, code] = key.split(':');
    const examId = examIdOf(iso, code);
    const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM exams WHERE id = ?', [examId]);
    if (!exists) continue;
    for (let i = 0; i < prog.sections.length; i += 1) {
      const s = prog.sections[i];
      const tid = `t_b1_${s.id}`;
      await db.runAsync(
        `INSERT INTO topics (id, subject_id, position, name_i18n, summary_i18n, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET subject_id = excluded.subject_id, position = excluded.position,
           name_i18n = excluded.name_i18n, summary_i18n = excluded.summary_i18n, updated_at = excluded.updated_at`,
        [tid, `s_${s.subject}`, 900 + i, j({ fr: s.name }), j({ fr: s.items.join('\n') }), now],
      );
      await db.runAsync(
        `INSERT INTO exam_topics (exam_id, topic_id, weight) VALUES (?, ?, 1) ON CONFLICT(exam_id, topic_id) DO NOTHING`,
        [examId, tid],
      );
      const paperKeys = s.subject === 'anglais' ? ['anglais'] : s.subject === 'economie' ? ['eco'] : prog.paperKeys;
      await db.runAsync(
        `INSERT INTO ex_program_sections (exam_id, topic_id, paper_keys, position) VALUES (?, ?, ?, ?)
         ON CONFLICT(exam_id, topic_id) DO UPDATE SET paper_keys = excluded.paper_keys, position = excluded.position`,
        [examId, tid, paperKeys.join(','), i],
      );
    }
  }
}

async function seedDocsAndMethods(db: SQLiteDatabase, now: number): Promise<void> {
  for (let i = 0; i < METHOD_CARDS.length; i += 1) {
    const m = METHOD_CARDS[i];
    const [iso, code] = m.exam.split(':');
    await db.runAsync(
      `INSERT INTO ex_methods (id, exam_id, paper_key, title, points, source, position) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET paper_key = excluded.paper_key, title = excluded.title, points = excluded.points,
         source = excluded.source, position = excluded.position`,
      [m.id, examIdOf(iso, code), m.paper, m.title, j(m.points), METHOD_SOURCE, i],
    );
  }
  for (const d of DOCS) {
    const [iso, code] = d.exam.split(':');
    // url et taille ne sont jamais écrasés : ils seront renseignés quand les packs en ligne existeront
    await db.runAsync(
      `INSERT INTO ex_docs (id, exam_id, year, paper_key, kind, title, source_name, pages, url, size_bytes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', NULL, ?)
       ON CONFLICT(id) DO UPDATE SET year = excluded.year, paper_key = excluded.paper_key, kind = excluded.kind,
         title = excluded.title, source_name = excluded.source_name, pages = excluded.pages, updated_at = excluded.updated_at`,
      [d.id, examIdOf(iso, code), d.year, d.paper, d.kind, d.title, d.source, d.pages, now],
    );
  }
}

async function seedBaseLinks(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM ex_base_links');
  let n = 0;
  for (const l of BASE_LINKS) {
    if (l.family) {
      await db.runAsync('INSERT INTO ex_base_links (id, base_code, family_code, exam_id, scope, note) VALUES (?, ?, ?, NULL, ?, ?)', [`bl_${(n += 1)}`, l.base, l.family, l.scope, l.note ?? null]);
    }
    for (const key of l.exams ?? []) {
      const [iso, code] = key.split(':');
      const id = examIdOf(iso, code);
      const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM exams WHERE id = ?', [id]);
      if (!exists) continue;
      await db.runAsync('INSERT INTO ex_base_links (id, base_code, family_code, exam_id, scope, note) VALUES (?, ?, NULL, ?, ?, ?)', [`bl_${(n += 1)}`, l.base, id, l.scope, l.note ?? null]);
    }
  }
}

async function seedAlerts(db: SQLiteDatabase, now: number): Promise<void> {
  const title: I18n = {
    fr: 'Ne paie jamais un intermédiaire', en: 'Never pay an intermediary', pt: 'Nunca pagues a um intermediário', ar: 'لا تدفع أبدًا لوسيط',
  };
  const body: I18n = {
    fr: 'Ne paie jamais un intermédiaire pour une inscription ou une admission. Passe uniquement par la source officielle du concours.',
    en: 'Never pay an intermediary for a registration or an admission. Use only the exam’s official source.',
    pt: 'Nunca pagues a um intermediário por uma inscrição ou admissão. Usa apenas a fonte oficial do concurso.',
    ar: 'لا تدفع أبدًا لوسيط مقابل تسجيل أو قبول. استعمل فقط المصدر الرسمي للمباراة.',
  };
  await db.runAsync(
    `INSERT INTO b1_alerts (id, kind, title_i18n, body_i18n, exam_id, source_label, verified, published_at) VALUES (?, 'advice', ?, ?, NULL, ?, 0, ?)
     ON CONFLICT(id) DO UPDATE SET title_i18n = excluded.title_i18n, body_i18n = excluded.body_i18n, source_label = excluded.source_label`,
    ['al_no_intermediary', j(title), j(body), `${B1_SOURCE_LABEL} – recommandations`, now],
  );
}

export async function seedB1(db: SQLiteDatabase, now: number, data: B1Data = DEFAULT_DATA): Promise<void> {
  // pays « Régional / international » : masqué des listes de pays (active = 0), sert d'ancrage aux concours multi-pays
  await db.runAsync(
    `INSERT INTO countries (id, iso2, name_i18n, default_lang, active, updated_at) VALUES ('c_INT', 'INT', ?, 'fr', 0, ?)
     ON CONFLICT(id) DO UPDATE SET name_i18n = excluded.name_i18n, updated_at = excluded.updated_at`,
    [j({ fr: 'Régional et international', en: 'Regional and international', pt: 'Regional e internacional', ar: 'إقليمي ودولي' }), now],
  );
  await seedReference(db);
  for (const e of data.exams) await seedExam(db, e, now);
  for (const d of data.details) await seedDetail(db, d, now);
  await seedPrograms(db, now);
  await seedDocsAndMethods(db, now);
  await seedBaseLinks(db);
  await seedAlerts(db, now);
}
