// Recherche plein texte hors-ligne : index inversé simple en SQL (tables c1_search_doc / c1_search_term).
// Choix : pas de FTS5 (module facultatif selon la build de SQLite d'expo-sqlite) → index inversé portable, testé sur node:sqlite.
import type { SQLiteDatabase } from 'expo-sqlite';

export type SearchKind = 'lesson' | 'flashcard' | 'question';
export type SearchDoc = { kind: SearchKind; ref: string; title: string; body: string; topicId?: string | null };
export type SearchHit = { kind: SearchKind; ref: string; title: string; snippet: string; topicId: string | null; score: number };

const MARKS = /\p{M}/gu;

export function normalizeText(s: string): string {
  let out = '';
  for (const ch of s.toLowerCase()) out += ch.normalize('NFD').replace(MARKS, '');
  return out;
}

export function tokenize(s: string): string[] {
  return normalizeText(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 || /\p{N}/u.test(w));
}

export function termCounts(text: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of tokenize(text)) m.set(w, (m.get(w) ?? 0) + 1);
  return m;
}

export function makeSnippet(body: string, tokens: string[], width = 140): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  if (flat.length <= width) return flat;
  const norm = normalizeText(flat);
  let at = -1;
  for (const t of tokens) {
    const k = norm.indexOf(t);
    if (k >= 0 && (at < 0 || k < at)) at = k;
  }
  const start = Math.max(0, (at < 0 ? 0 : at) - 30);
  const cut = flat.slice(start, start + width);
  return `${start > 0 ? '…' : ''}${cut}${start + width < flat.length ? '…' : ''}`;
}

export async function removeFromIndex(db: SQLiteDatabase, kind: SearchKind, ref: string): Promise<void> {
  await db.runAsync('DELETE FROM c1_search_term WHERE kind = ? AND ref = ?', [kind, ref]);
  await db.runAsync('DELETE FROM c1_search_doc WHERE kind = ? AND ref = ?', [kind, ref]);
}

// À appeler dans la même transaction que l'écriture du contenu
export async function indexDoc(db: SQLiteDatabase, doc: SearchDoc): Promise<void> {
  await removeFromIndex(db, doc.kind, doc.ref);
  await db.runAsync('INSERT INTO c1_search_doc (kind, ref, title, body, topic_id) VALUES (?, ?, ?, ?, ?)', [
    doc.kind, doc.ref, doc.title, doc.body, doc.topicId ?? null,
  ]);
  const terms = termCounts(`${doc.title} ${doc.title} ${doc.body}`);
  for (const [term, n] of terms) {
    await db.runAsync('INSERT INTO c1_search_term (term, kind, ref, n) VALUES (?, ?, ?, ?)', [term, doc.kind, doc.ref, n]);
  }
}

export async function searchContent(
  db: SQLiteDatabase,
  query: string,
  opts: { limit?: number; kinds?: SearchKind[] } = {},
): Promise<SearchHit[]> {
  const tokens = [...new Set(tokenize(query))].slice(0, 6);
  if (tokens.length === 0) return [];
  let acc: Map<string, { kind: SearchKind; ref: string; score: number }> | null = null;
  for (const tok of tokens) {
    const rows = await db.getAllAsync<{ kind: SearchKind; ref: string; n: number }>(
      'SELECT kind, ref, SUM(n) AS n FROM c1_search_term WHERE term >= ? AND term < ? GROUP BY kind, ref',
      [tok, tok + '￿'],
    );
    const cur = new Map<string, { kind: SearchKind; ref: string; score: number }>();
    for (const r of rows) {
      if (opts.kinds && !opts.kinds.includes(r.kind)) continue;
      const key = `${r.kind}:${r.ref}`;
      const prev = acc?.get(key);
      if (acc && !prev) continue;
      cur.set(key, { kind: r.kind, ref: r.ref, score: (prev?.score ?? 0) + r.n });
    }
    acc = cur;
    if (cur.size === 0) return [];
  }
  const ranked = [...(acc ?? new Map()).values()].sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 30);
  const hits: SearchHit[] = [];
  for (const r of ranked) {
    const d = await db.getFirstAsync<{ title: string; body: string; topic_id: string | null }>(
      'SELECT title, body, topic_id FROM c1_search_doc WHERE kind = ? AND ref = ?',
      [r.kind, r.ref],
    );
    if (d) hits.push({ kind: r.kind, ref: r.ref, title: d.title, snippet: makeSnippet(d.body, tokens), topicId: d.topic_id, score: r.score });
  }
  return hits;
}
