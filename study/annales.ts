// Statistiques d'annales par chapitre. Logique pure : agrège des lignes (annale, chapitre, nombre de sujets).
export type ThemeRow = { annaleId: string; chapter: string; count: number };
export type ChapterStat = { chapter: string; total: number; papers: number; share: number };

export function chapterStats(rows: ThemeRow[]): ChapterStat[] {
  const byChapter = new Map<string, { total: number; papers: Set<string> }>();
  let grand = 0;
  for (const r of rows) {
    if (!(r.count > 0)) continue;
    const cur = byChapter.get(r.chapter) ?? { total: 0, papers: new Set<string>() };
    cur.total += r.count;
    cur.papers.add(r.annaleId);
    byChapter.set(r.chapter, cur);
    grand += r.count;
  }
  return [...byChapter.entries()]
    .map(([chapter, v]) => ({ chapter, total: v.total, papers: v.papers.size, share: grand ? v.total / grand : 0 }))
    .sort((a, b) => b.total - a.total || a.chapter.localeCompare(b.chapter));
}

// Remonte les chapitres jamais tombés (à ne pas confondre avec « sans importance » : l'échantillon peut être petit)
export function missingChapters(all: string[], stats: ChapterStat[]): string[] {
  const seen = new Set(stats.map((s) => s.chapter));
  return all.filter((c) => !seen.has(c));
}
