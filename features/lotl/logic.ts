// Logique pure du lot l : structure des matières et formats (sans contenu inventé), gabarits de documents, guide de frais, suivi physique.

// ---------- Matières (3.1) ----------
export type LSubject = { id: 'info' | 'law' | 'bio' | 'psy'; codes: string[]; icon: string };
export const L_SUBJECTS: LSubject[] = [
  { id: 'info', codes: ['informatique'], icon: 'laptop-outline' },
  { id: 'law', codes: ['droit', 'droit_public', 'economie', 'finances_publiques'], icon: 'scale-outline' },
  { id: 'bio', codes: ['biologie'], icon: 'medkit-outline' },
  { id: 'psy', codes: ['psychotechnique', 'logique'], icon: 'extension-puzzle-outline' },
];

// Formats : dans l'application (in_app), via un pack en ligne (pack), ou jamais (never : PDF). Aucun contenu n'est décrit ici.
export type FormatAvail = 'in_app' | 'pack' | 'pack_no_player';
export const L_FORMATS: { id: string; avail: FormatAvail; icon: string; route: string | null }[] = [
  { id: 'lessons', avail: 'in_app', icon: 'reader-outline', route: '/packs' },
  { id: 'sheets', avail: 'in_app', icon: 'document-text-outline', route: null },
  { id: 'cards', avail: 'in_app', icon: 'albums-outline', route: null },
  { id: 'annales', avail: 'pack', icon: 'library-outline', route: '/annales' },
  { id: 'corrections', avail: 'pack', icon: 'checkmark-done-outline', route: '/annales' },
  { id: 'videoCorr', avail: 'pack_no_player', icon: 'videocam-outline', route: '/packs' },
];
export function formatsByAvail(a: FormatAvail) { return L_FORMATS.filter((f) => f.avail === a); }

// ---------- Modèles de documents (2.3) ----------
export type DocKind = 'letter' | 'cv' | 'request';
export const DOC_KINDS: DocKind[] = ['letter', 'cv', 'request'];
export const DOC_FIELDS: Record<DocKind, string[]> = {
  letter: ['fullName', 'place', 'recipient', 'examName', 'motivation', 'strengths', 'closing'],
  cv: ['fullName', 'contact', 'education', 'experience', 'skills', 'languages', 'interests'],
  request: ['fullName', 'place', 'recipient', 'object', 'body', 'attachments', 'closing'],
};
export type DocFields = Record<string, string>;

/** Texte du gabarit : chaque champ vide reste visible comme « [champ] » à compléter. Aucun contenu n'est inventé. */
export function renderDoc(kind: DocKind, fields: DocFields, labels: Record<string, string>): string {
  return DOC_FIELDS[kind].map((k) => {
    const v = (fields[k] ?? '').trim();
    return `${labels[k]} : ${v || `[${labels[k]}]`}`;
  }).join('\n');
}
export function missingFields(kind: DocKind, fields: DocFields): string[] {
  return DOC_FIELDS[kind].filter((k) => !(fields[k] ?? '').trim());
}
export function docProgress(kind: DocKind, fields: DocFields): number {
  const n = DOC_FIELDS[kind].length; return (n - missingFields(kind, fields).length) / n;
}
export function parseFields(json: string | null): DocFields {
  try {
    const o = JSON.parse(json ?? '{}');
    if (!o || typeof o !== 'object') return {};
    return Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'string')) as DocFields;
  } catch { return {}; }
}

// ---------- Guide de paiement (2.3) ----------
export const FEE_STEPS = ['notice', 'channel', 'amount', 'deadline', 'receipt', 'scam'] as const;
export type FeeInput = { examLabel: string; amountText?: string; channel?: string; reference?: string; paidOn?: string; receiptKept?: boolean };
export function validateFee(i: FeeInput): 'ok' | 'exam' | 'date' {
  if (!i.examLabel || i.examLabel.trim().length < 2 || i.examLabel.trim().length > 120) return 'exam';
  if (i.paidOn && !/^\d{4}-\d{2}-\d{2}$/.test(i.paidOn)) return 'date';
  return 'ok';
}
/** Un paiement n'est « complet » que s'il a une date et que le reçu est conservé. */
export function feeComplete(i: { paidOn?: string | null; receiptKept?: boolean }): boolean { return !!i.paidOn && !!i.receiptKept; }

// ---------- Préparation physique (4.7) ----------
export type PhysEntry = { testLabel: string; value: number; unit: string; better: 'higher' | 'lower'; doneOn: string };
export function validatePhys(i: { testLabel: string; value: number; unit: string; doneOn: string }): 'ok' | 'test' | 'value' | 'unit' | 'date' {
  if (!i.testLabel || i.testLabel.trim().length < 2 || i.testLabel.trim().length > 60) return 'test';
  if (!Number.isFinite(i.value) || i.value < 0) return 'value';
  if (!i.unit || i.unit.trim().length < 1 || i.unit.trim().length > 12) return 'unit';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.doneOn)) return 'date';
  return 'ok';
}
export type PhysSummary = { testLabel: string; unit: string; count: number; first: number; last: number; best: number; delta: number; improved: boolean | null };
/** Résumé par test et unité ; uniquement calculé sur les valeurs saisies. delta = dernière - première. */
export function summarizePhys(entries: PhysEntry[]): PhysSummary[] {
  const groups = new Map<string, PhysEntry[]>();
  for (const e of entries) { const k = `${e.testLabel.trim().toLowerCase()}|${e.unit.trim().toLowerCase()}`; groups.set(k, [...(groups.get(k) ?? []), e]); }
  return [...groups.values()].map((g) => {
    const s = [...g].sort((a, b) => a.doneOn.localeCompare(b.doneOn));
    const last = s[s.length - 1]; const vals = s.map((x) => x.value);
    const best = last.better === 'lower' ? Math.min(...vals) : Math.max(...vals);
    const delta = last.value - s[0].value;
    return { testLabel: last.testLabel, unit: last.unit, count: s.length, first: s[0].value, last: last.value, best, delta, improved: s.length < 2 || delta === 0 ? null : (last.better === 'lower' ? delta < 0 : delta > 0) };
  }).sort((a, b) => a.testLabel.localeCompare(b.testLabel));
}
