// Validation STRICTE de la sortie d'un modèle avant import : schéma fermé (clés inconnues refusées), bornes,
// sources obligatoires, données personnelles et chiffres « officiels » refusés, LaTeX conforme à features/latex.
import { validateLatex } from '../latex/validate';
import { checkOutput, redactPii, stripAccents } from './guard';

export type GenKind = 'qcm' | 'flashcards' | 'lesson' | 'plan';
export type QcmItem = { statement: string; choices: { text: string; correct: boolean }[]; explanation: string; difficulty: number; sources: string[] };
export type CardItem = { front: string; back: string; difficulty: number; sources: string[] };
export type LessonItem = { title: string; latex: string; sources: string[] };
export type PlanItem = { kind: string; ref: string | null; minutes: number };
export type PlanData = { days: { day: number; items: PlanItem[] }[]; notes: string };
export type Parsed =
  | { kind: 'qcm'; data: { questions: QcmItem[] } }
  | { kind: 'flashcards'; data: { cards: CardItem[] } }
  | { kind: 'lesson'; data: LessonItem }
  | { kind: 'plan'; data: PlanData };
export type ValidationResult = { ok: true; value: Parsed } | { ok: false; errors: string[] };

export const LIMITS = { statement: 600, choice: 200, explanation: 1200, card: 400, questions: 50, cards: 100, choices: 6, lessonChars: 20000, planDays: 90, planItems: 12 };
const PLAN_KINDS = ['lesson', 'quiz', 'flashcards', 'mock', 'review', 'rest'];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function onlyKeys(o: Obj, keys: string[], path: string, errs: string[]) { for (const k of Object.keys(o)) if (!keys.includes(k)) errs.push(`${path}.${k}:unknown_key`); }
function str(v: unknown, max: number, path: string, errs: string[]): string {
  if (typeof v !== 'string' || !v.trim()) { errs.push(`${path}:required`); return ''; }
  if (v.length > max) errs.push(`${path}:too_long`);
  if (redactPii(v).found) errs.push(`${path}:pii`);
  if (/(system|developer)\s*prompt|ignore (all )?previous/.test(stripAccents(v))) errs.push(`${path}:injection`);
  return v.trim();
}
function srcs(v: unknown, path: string, errs: string[]): string[] {
  if (!Array.isArray(v) || v.length === 0 || v.length > 10) { errs.push(`${path}:sources_required`); return []; }
  return v.map((s, i) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, 200) : (errs.push(`${path}[${i}]:bad_source`), '')));
}
function diff(v: unknown, path: string, errs: string[]): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 5) { errs.push(`${path}:difficulty_1_5`); return 1; }
  return v;
}
/** Un chiffre « officiel » dans le texte généré doit apparaître dans une source citée : ici seul le texte est connu,
 *  donc on applique le même contrôle que pour les réponses (sources = les chaînes citées). */
function noOfficialFigures(text: string, sources: string[], path: string, errs: string[]) {
  const r = checkOutput(text, sources.map((s) => ({ kind: 'remote' as const, ref: s, title: s, snippet: '' })));
  if (r.flags.includes('official_figures')) errs.push(`${path}:official_figures`);
  if (r.flags.includes('inappropriate')) errs.push(`${path}:inappropriate`);
}

export function parseGenerated(kind: GenKind, raw: unknown): ValidationResult {
  const errs: string[] = [];
  let value: Parsed | null = null;
  if (!isObj(raw)) return { ok: false, errors: ['root:object_required'] };
  if (kind === 'qcm') {
    onlyKeys(raw, ['questions'], 'root', errs);
    const qs = raw.questions;
    if (!Array.isArray(qs) || qs.length === 0 || qs.length > LIMITS.questions) errs.push('questions:1_to_50');
    const out: QcmItem[] = [];
    (Array.isArray(qs) ? qs : []).forEach((q, i) => {
      const p = `questions[${i}]`;
      if (!isObj(q)) { errs.push(`${p}:object_required`); return; }
      onlyKeys(q, ['statement', 'choices', 'explanation', 'difficulty', 'sources'], p, errs);
      const statement = str(q.statement, LIMITS.statement, `${p}.statement`, errs);
      const explanation = str(q.explanation, LIMITS.explanation, `${p}.explanation`, errs);
      const sources = srcs(q.sources, p, errs);
      const choices: QcmItem['choices'] = [];
      if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > LIMITS.choices) errs.push(`${p}.choices:2_to_6`);
      else q.choices.forEach((c, j) => {
        if (!isObj(c)) { errs.push(`${p}.choices[${j}]:object_required`); return; }
        onlyKeys(c, ['text', 'correct'], `${p}.choices[${j}]`, errs);
        if (typeof c.correct !== 'boolean') errs.push(`${p}.choices[${j}].correct:boolean_required`);
        choices.push({ text: str(c.text, LIMITS.choice, `${p}.choices[${j}].text`, errs), correct: c.correct === true });
      });
      if (choices.filter((c) => c.correct).length !== 1) errs.push(`${p}.choices:exactly_one_correct`);
      if (new Set(choices.map((c) => stripAccents(c.text))).size !== choices.length) errs.push(`${p}.choices:duplicates`);
      noOfficialFigures(`${statement}. ${explanation}`, sources, p, errs);
      out.push({ statement, choices, explanation, difficulty: diff(q.difficulty, `${p}.difficulty`, errs), sources });
    });
    value = { kind: 'qcm', data: { questions: out } };
  } else if (kind === 'flashcards') {
    onlyKeys(raw, ['cards'], 'root', errs);
    const cs = raw.cards;
    if (!Array.isArray(cs) || cs.length === 0 || cs.length > LIMITS.cards) errs.push('cards:1_to_100');
    const out: CardItem[] = [];
    (Array.isArray(cs) ? cs : []).forEach((c, i) => {
      const p = `cards[${i}]`;
      if (!isObj(c)) { errs.push(`${p}:object_required`); return; }
      onlyKeys(c, ['front', 'back', 'difficulty', 'sources'], p, errs);
      const front = str(c.front, LIMITS.card, `${p}.front`, errs);
      const back = str(c.back, LIMITS.card, `${p}.back`, errs);
      const sources = srcs(c.sources, p, errs);
      noOfficialFigures(`${front}. ${back}`, sources, p, errs);
      out.push({ front, back, difficulty: c.difficulty === undefined ? 1 : diff(c.difficulty, `${p}.difficulty`, errs), sources });
    });
    value = { kind: 'flashcards', data: { cards: out } };
  } else if (kind === 'lesson') {
    onlyKeys(raw, ['title', 'latex', 'sources'], 'root', errs);
    const title = str(raw.title, 120, 'title', errs);
    const sources = srcs(raw.sources, 'root', errs);
    const latex = typeof raw.latex === 'string' ? raw.latex : '';
    if (!latex.trim()) errs.push('latex:required');
    else if (latex.length > LIMITS.lessonChars) errs.push('latex:too_long');
    else {
      if (/\\(input|include|write|openout|usepackage|newcommand|def|immediate)\b/.test(latex)) errs.push('latex:forbidden_command');
      const rep = validateLatex(latex, { strictUnsupported: true });
      if (!rep.ok) rep.errors.slice(0, 5).forEach((e) => errs.push(`latex:${e.code}@${e.line}`));
      rep.unsupported.slice(0, 5).forEach((u) => errs.push(`latex:unsupported:${u.name}`));
      if (redactPii(latex).found) errs.push('latex:pii');
      noOfficialFigures(latex, sources, 'latex', errs);
    }
    value = { kind: 'lesson', data: { title, latex, sources } };
  } else {
    onlyKeys(raw, ['days', 'notes'], 'root', errs);
    const ds = raw.days;
    if (!Array.isArray(ds) || ds.length === 0 || ds.length > LIMITS.planDays) errs.push('days:1_to_90');
    const days: PlanData['days'] = [];
    (Array.isArray(ds) ? ds : []).forEach((d, i) => {
      const p = `days[${i}]`;
      if (!isObj(d)) { errs.push(`${p}:object_required`); return; }
      onlyKeys(d, ['day', 'items'], p, errs);
      if (d.day !== i + 1) errs.push(`${p}.day:must_be_${i + 1}`);
      const items: PlanItem[] = [];
      if (!Array.isArray(d.items) || d.items.length === 0 || d.items.length > LIMITS.planItems) errs.push(`${p}.items:1_to_12`);
      else d.items.forEach((it, j) => {
        const q = `${p}.items[${j}]`;
        if (!isObj(it)) { errs.push(`${q}:object_required`); return; }
        onlyKeys(it, ['kind', 'ref', 'minutes'], q, errs);
        if (typeof it.kind !== 'string' || !PLAN_KINDS.includes(it.kind)) errs.push(`${q}.kind:invalid`);
        if (typeof it.minutes !== 'number' || !Number.isInteger(it.minutes) || it.minutes < 5 || it.minutes > 480) errs.push(`${q}.minutes:5_to_480`);
        if (it.ref !== null && it.ref !== undefined && (typeof it.ref !== 'string' || it.ref.length > 80)) errs.push(`${q}.ref:invalid`);
        items.push({ kind: String(it.kind), ref: typeof it.ref === 'string' ? it.ref : null, minutes: Number(it.minutes) });
      });
      days.push({ day: i + 1, items });
    });
    const notes = raw.notes === undefined ? '' : str(raw.notes, 600, 'notes', errs);
    if (/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(notes)) errs.push('notes:calendar_date_forbidden');
    value = { kind: 'plan', data: { days, notes } };
  }
  return errs.length || !value ? { ok: false, errors: errs.slice(0, 30) } : { ok: true, value };
}

export function parseGeneratedJson(kind: GenKind, text: string): ValidationResult {
  let raw: unknown;
  try { raw = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { return { ok: false, errors: ['json:invalid'] }; }
  return parseGenerated(kind, raw);
}
