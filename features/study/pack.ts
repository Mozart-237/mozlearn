// Format de pack de contenu (voir docs/PACK_FORMAT.md) : types + validation stricte. Pur : aucune base de données.
import { validateLatex } from '../latex/validate';
import { validateMindMap, type MindMapData } from './mindmap';

export const PACK_FORMAT = 'mozlearn-pack';
export const PACK_SCHEMA = 1;
export const LANGS = ['fr', 'en', 'ar', 'pt'] as const;
export type PackLang = (typeof LANGS)[number];

export type PackMedia = { id: string; kind: 'image' | 'video' | 'audio' | 'pdf'; file: string; caption?: string };
export type PackLesson = {
  id: string; topic: string; title: string; format: 'latex' | 'richtext'; body: string; durationMin?: number; difficulty?: number;
  media?: PackMedia[]; provenance?: { model?: string; date?: string };
};
export type PackFlashcard = { id: string; topic: string; front: string; back: string; difficulty?: number };
export type PackQuestion = {
  id: string; topic: string; chapter: string; kind: 'single' | 'multiple' | 'true_false' | 'numeric';
  statement: string; choices?: { label: string; correct: boolean }[]; answerKey?: { numeric?: number; tolerance?: number };
  explanation: string; difficulty: number; points?: number; year?: number;
};
export type PackMindMap = { id: string; topic: string; title: string } & MindMapData;
export type PackAnnale = {
  id: string; exam: string; year: number; title: string; pdfUrl?: string; solutionUrl?: string;
  themes: { chapter: string; count: number }[]; example?: boolean;
};
export type PackTopic = { id: string; subject: string; name: string; summary?: string };
export type Pack = {
  format: typeof PACK_FORMAT; schema: number; id: string; version: number; lang: PackLang; title: string;
  scope: { exam?: string; subject: string };
  generated?: { by: 'ai' | 'human'; model?: string; date?: string };
  reviewed?: 0 | 1; reviewer?: string;
  topics?: PackTopic[]; lessons?: PackLesson[]; flashcards?: PackFlashcard[]; questions?: PackQuestion[];
  mindmaps?: PackMindMap[]; annales?: PackAnnale[];
};

export type PackIssue = { path: string; message: string };
export type PackCheck = { ok: boolean; errors: PackIssue[]; warnings: PackIssue[]; counts: Record<string, number> };

const ID = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max = 100000): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function safeMediaPath(file: string): boolean {
  return typeof file === 'string' && file.length > 0 && file.length < 200 && !file.startsWith('/') && !file.includes('..') && !file.includes('\\') && !/^[a-z][a-z0-9+.-]*:/i.test(file);
}

export function validatePack(input: unknown, opts: { existingTopics?: string[]; maxUnsupportedPerLesson?: number } = {}): PackCheck {
  const errors: PackIssue[] = [];
  const warnings: PackIssue[] = [];
  const err = (path: string, message: string) => { if (errors.length < 200) errors.push({ path, message }); };
  const counts = { topics: 0, lessons: 0, flashcards: 0, questions: 0, mindmaps: 0, annales: 0 };
  if (!isObj(input)) return { ok: false, errors: [{ path: '', message: 'le pack doit être un objet JSON' }], warnings, counts };
  const p = input;
  if (p.format !== PACK_FORMAT) err('format', `doit valoir « ${PACK_FORMAT} »`);
  if (p.schema !== PACK_SCHEMA) err('schema', `version de schéma non gérée (attendu ${PACK_SCHEMA})`);
  if (typeof p.id !== 'string' || !ID.test(p.id)) err('id', 'identifiant invalide (a-z 0-9 _ . -, 64 max)');
  if (!Number.isInteger(p.version) || (p.version as number) < 1) err('version', 'entier ≥ 1 attendu');
  if (!LANGS.includes(p.lang as PackLang)) err('lang', 'fr, en, ar ou pt attendu');
  if (!isStr(p.title, 200)) err('title', 'titre requis');
  if (!isObj(p.scope) || !isStr(p.scope.subject, 64)) err('scope.subject', 'code de matière requis');
  if (isObj(p.scope) && p.scope.exam !== undefined && !isStr(p.scope.exam, 64)) err('scope.exam', 'code de concours invalide');
  const reviewed = p.reviewed ?? 0;
  if (reviewed !== 0 && reviewed !== 1) err('reviewed', '0 ou 1 attendu');
  const gen = p.generated;
  if (gen !== undefined) {
    if (!isObj(gen) || (gen.by !== 'ai' && gen.by !== 'human')) err('generated.by', 'ai ou human attendu');
    else {
      if (gen.date !== undefined && (typeof gen.date !== 'string' || !DATE.test(gen.date))) err('generated.date', 'format AAAA-MM-JJ attendu');
      if (gen.by === 'ai' && !isStr(gen.model, 100)) err('generated.model', 'le modèle est obligatoire pour un contenu généré par IA (provenance)');
      if (gen.by === 'ai' && reviewed === 1 && !isStr(p.reviewer, 100)) err('reviewed', 'contenu IA marqué relu sans relecteur (reviewer)');
    }
  } else if (reviewed === 1 && !isStr(p.reviewer, 100)) err('reviewed', 'reviewed = 1 exige un relecteur (reviewer)');

  const list = (key: string): unknown[] => {
    const v = p[key];
    if (v === undefined) return [];
    if (!Array.isArray(v)) { err(key, 'tableau attendu'); return []; }
    if (v.length > 5000) { err(key, 'trop d’éléments (5000 max)'); return []; }
    return v;
  };
  const seen = new Map<string, Set<string>>();
  const unique = (kind: string, id: unknown, path: string): boolean => {
    if (typeof id !== 'string' || !ID.test(id)) { err(`${path}.id`, 'identifiant invalide'); return false; }
    const set = seen.get(kind) ?? new Set<string>();
    seen.set(kind, set);
    if (set.has(id)) { err(`${path}.id`, `identifiant en double : ${id}`); return false; }
    set.add(id);
    return true;
  };

  const topicIds = new Set<string>(opts.existingTopics ?? []);
  const packTopics = new Set<string>();
  list('topics').forEach((t, i) => {
    const path = `topics[${i}]`;
    if (!isObj(t)) return err(path, 'objet attendu');
    counts.topics += 1;
    if (unique('topics', t.id, path)) { topicIds.add(t.id as string); packTopics.add(t.id as string); }
    if (!isStr(t.subject, 64)) err(`${path}.subject`, 'code de matière requis');
    if (!isStr(t.name, 200)) err(`${path}.name`, 'nom requis');
  });
  const topicRef = (t: unknown, path: string) => {
    if (typeof t !== 'string' || !topicIds.has(t)) err(`${path}.topic`, `thème inconnu : ${String(t)}`);
  };

  list('lessons').forEach((l, i) => {
    const path = `lessons[${i}]`;
    if (!isObj(l)) return err(path, 'objet attendu');
    counts.lessons += 1;
    unique('lessons', l.id, path);
    topicRef(l.topic, path);
    if (!isStr(l.title, 200)) err(`${path}.title`, 'titre requis');
    if (l.format !== 'latex' && l.format !== 'richtext') err(`${path}.format`, 'latex ou richtext attendu');
    if (!isStr(l.body, 300000)) err(`${path}.body`, 'contenu requis (300 000 caractères max)');
    if (l.difficulty !== undefined && !(Number.isInteger(l.difficulty) && (l.difficulty as number) >= 1 && (l.difficulty as number) <= 5)) err(`${path}.difficulty`, '1 à 5');
    if (l.durationMin !== undefined && !(Number.isInteger(l.durationMin) && (l.durationMin as number) >= 0 && (l.durationMin as number) < 1000)) err(`${path}.durationMin`, 'minutes entières');
    if (l.format === 'latex' && typeof l.body === 'string') {
      const r = validateLatex(l.body);
      for (const e of r.errors.slice(0, 5)) err(`${path}.body`, `LaTeX ligne ${e.line} : ${e.message}`);
      const n = r.unsupported.reduce((s, u) => s + u.count, 0);
      if (n > 0) warnings.push({ path: `${path}.body`, message: `${n} commande(s) non gérée(s) affichée(s) en texte : ${r.unsupported.slice(0, 6).map((u) => u.name).join(', ')}` });
      if (opts.maxUnsupportedPerLesson !== undefined && n > opts.maxUnsupportedPerLesson) err(`${path}.body`, `trop de commandes non gérées (${n})`);
    }
    if (l.media !== undefined) {
      if (!Array.isArray(l.media)) err(`${path}.media`, 'tableau attendu');
      else (l.media as unknown[]).forEach((m, k) => {
        const mp = `${path}.media[${k}]`;
        if (!isObj(m)) return err(mp, 'objet attendu');
        if (typeof m.id !== 'string' || !ID.test(m.id)) err(`${mp}.id`, 'identifiant invalide');
        if (!['image', 'video', 'audio', 'pdf'].includes(m.kind as string)) err(`${mp}.kind`, 'image, video, audio ou pdf');
        if (typeof m.file !== 'string' || !safeMediaPath(m.file)) err(`${mp}.file`, 'chemin relatif au pack requis (pas de « .. », pas d’URL)');
      });
    }
    if (isObj(l.provenance) && l.provenance.date !== undefined && !(typeof l.provenance.date === 'string' && DATE.test(l.provenance.date))) err(`${path}.provenance.date`, 'AAAA-MM-JJ');
  });

  list('flashcards').forEach((c, i) => {
    const path = `flashcards[${i}]`;
    if (!isObj(c)) return err(path, 'objet attendu');
    counts.flashcards += 1;
    unique('flashcards', c.id, path);
    topicRef(c.topic, path);
    if (!isStr(c.front, 2000)) err(`${path}.front`, 'recto requis');
    if (!isStr(c.back, 4000)) err(`${path}.back`, 'verso requis');
  });

  list('questions').forEach((q, i) => {
    const path = `questions[${i}]`;
    if (!isObj(q)) return err(path, 'objet attendu');
    counts.questions += 1;
    unique('questions', q.id, path);
    topicRef(q.topic, path);
    if (!isStr(q.chapter, 80)) err(`${path}.chapter`, 'chapitre requis');
    if (!isStr(q.statement, 4000)) err(`${path}.statement`, 'énoncé requis');
    if (!isStr(q.explanation, 6000)) err(`${path}.explanation`, 'explication requise');
    if (!Number.isInteger(q.difficulty) || (q.difficulty as number) < 1 || (q.difficulty as number) > 5) err(`${path}.difficulty`, '1 à 5');
    if (!['single', 'multiple', 'true_false', 'numeric'].includes(q.kind as string)) err(`${path}.kind`, 'single, multiple, true_false ou numeric');
    if (q.kind === 'numeric') {
      if (!isObj(q.answerKey) || typeof q.answerKey.numeric !== 'number' || !Number.isFinite(q.answerKey.numeric)) err(`${path}.answerKey.numeric`, 'valeur numérique requise');
    } else {
      const ch = q.choices;
      if (!Array.isArray(ch) || ch.length < 2 || ch.length > 8) err(`${path}.choices`, '2 à 8 choix');
      else {
        const labels = new Set<string>();
        let good = 0;
        (ch as unknown[]).forEach((c, k) => {
          if (!isObj(c) || !isStr(c.label, 500) || typeof c.correct !== 'boolean') return err(`${path}.choices[${k}]`, '{ label, correct } attendu');
          if (labels.has(c.label)) err(`${path}.choices[${k}]`, 'choix en double');
          labels.add(c.label);
          if (c.correct) good += 1;
        });
        if (q.kind === 'multiple' ? good < 1 : good !== 1) err(`${path}.choices`, q.kind === 'multiple' ? 'au moins une bonne réponse' : 'exactement une bonne réponse');
      }
    }
  });

  list('mindmaps').forEach((m, i) => {
    const path = `mindmaps[${i}]`;
    if (!isObj(m)) return err(path, 'objet attendu');
    counts.mindmaps += 1;
    unique('mindmaps', m.id, path);
    topicRef(m.topic, path);
    if (!isStr(m.title, 200)) err(`${path}.title`, 'titre requis');
    for (const e of validateMindMap({ nodes: m.nodes, links: m.links })) err(path, e);
  });

  list('annales').forEach((a, i) => {
    const path = `annales[${i}]`;
    if (!isObj(a)) return err(path, 'objet attendu');
    counts.annales += 1;
    unique('annales', a.id, path);
    if (!isStr(a.exam, 64)) err(`${path}.exam`, 'code de concours requis');
    if (!Number.isInteger(a.year) || (a.year as number) < 1950 || (a.year as number) > 2100) err(`${path}.year`, 'année invalide');
    if (!isStr(a.title, 200)) err(`${path}.title`, 'titre requis');
    for (const k of ['pdfUrl', 'solutionUrl'] as const) {
      const v = a[k];
      if (v === undefined) continue;
      if (typeof v !== 'string' || !/^https:\/\/[^\s]+$/.test(v) ) err(`${path}.${k}`, 'URL https attendue (le PDF lui-même n’est jamais embarqué)');
    }
    if (!Array.isArray(a.themes)) err(`${path}.themes`, 'tableau attendu');
    else (a.themes as unknown[]).forEach((t, k) => {
      if (!isObj(t) || !isStr(t.chapter, 80) || !Number.isInteger(t.count) || (t.count as number) < 0 || (t.count as number) > 1000) err(`${path}.themes[${k}]`, '{ chapter, count entier } attendu');
    });
  });

  const known = new Set(['format', 'schema', 'id', 'version', 'lang', 'title', 'scope', 'generated', 'reviewed', 'reviewer', 'topics', 'lessons', 'flashcards', 'questions', 'mindmaps', 'annales']);
  for (const k of Object.keys(p)) if (!known.has(k)) warnings.push({ path: k, message: 'champ inconnu ignoré' });
  void packTopics;
  return { ok: errors.length === 0, errors, warnings, counts };
}
