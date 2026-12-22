// Annotations de leçons : surlignages, notes, signets (ancrés sur un bloc de la leçon). Logique pure.
export type AnnotationKind = 'highlight' | 'note' | 'bookmark';
export const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'pink'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

export type Annotation = {
  id: string; lessonId: string; kind: AnnotationKind; block: number; quote: string; note: string | null;
  color: string | null; createdAt: number; updatedAt: number;
};

export const MAX_NOTE_LENGTH = 2000;
export const MAX_QUOTE_LENGTH = 300;

export function bookmarkId(userId: string, lessonId: string, block: number): string {
  return `${userId}:${lessonId}:bm:${block}`;
}

export function clipQuote(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > MAX_QUOTE_LENGTH ? flat.slice(0, MAX_QUOTE_LENGTH - 1) + '…' : flat;
}

export function validateNote(note: string): { ok: true; value: string } | { ok: false; reason: 'empty' | 'too_long' } {
  const v = note.trim();
  if (!v) return { ok: false, reason: 'empty' };
  if (v.length > MAX_NOTE_LENGTH) return { ok: false, reason: 'too_long' };
  return { ok: true, value: v };
}

// Index par bloc pour l'affichage du lecteur : un surlignage colore le bloc, une note/un signet affiche une pastille
export function indexByBlock(list: Annotation[]): Map<number, Annotation[]> {
  const m = new Map<number, Annotation[]>();
  for (const a of list) m.set(a.block, [...(m.get(a.block) ?? []), a]);
  return m;
}

// Fusion « dernier écrit gagne » (utilisée pour rejouer des changements reçus du serveur)
export function mergeLastWrite(local: Annotation | null, remote: Annotation): Annotation {
  return !local || remote.updatedAt >= local.updatedAt ? remote : local;
}
