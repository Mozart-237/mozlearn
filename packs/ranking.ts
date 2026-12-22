import type { PackMeta } from './types';

/** Ordre de téléchargement : concours choisi d'abord, puis 5 étoiles, puis 4, puis priorité serveur, puis taille. */
export function rankPacks<T extends Pick<PackMeta, 'examId' | 'stars' | 'priority' | 'sizeBytes' | 'id'>>(
  packs: T[],
  chosenExamId: string | null,
): T[] {
  const key = (p: T) => [
    chosenExamId && p.examId === chosenExamId ? 0 : 1,
    (p.stars ?? 0) >= 5 ? 0 : (p.stars ?? 0) === 4 ? 1 : 2,
    p.priority ?? 100,
    p.sizeBytes ?? 0,
  ];
  return [...packs].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return a.id.localeCompare(b.id);
  });
}

/** Compare des versions entières. */
export function isNewer(remote: number, local: number | null | undefined): boolean {
  return local != null && remote > local;
}

/** Fichiers à (re)télécharger entre l'ancien état local et le nouveau manifeste (mise à jour différentielle). */
export function diffFiles(
  local: { path: string; sha256: string }[],
  remote: { path: string; size: number; sha256: string }[],
) {
  const have = new Map(local.map((f) => [f.path, f.sha256]));
  const want = new Set(remote.map((f) => f.path));
  const changed = remote.filter((f) => have.get(f.path) !== f.sha256);
  const unchanged = remote.filter((f) => have.get(f.path) === f.sha256);
  const removed = local.filter((f) => !want.has(f.path)).map((f) => f.path);
  return { changed, unchanged, removed, bytesToFetch: changed.reduce((s, f) => s + f.size, 0) };
}

/** Packs à proposer au nettoyage : les moins récemment utilisés d'abord, jamais ceux du concours choisi
 *  sauf si c'est la seule façon de libérer l'espace demandé. */
export function pickCleanup(
  packs: { id: string; examId: string | null; diskBytes: number; lastUsedAt: number | null; downloadedAt?: number | null }[],
  needBytes: number,
  chosenExamId: string | null,
): string[] {
  const used = (p: (typeof packs)[number]) => p.lastUsedAt ?? p.downloadedAt ?? 0;
  const order = [...packs].sort((a, b) => {
    const ca = chosenExamId && a.examId === chosenExamId ? 1 : 0;
    const cb = chosenExamId && b.examId === chosenExamId ? 1 : 0;
    return ca - cb || used(a) - used(b);
  });
  const out: string[] = [];
  let freed = 0;
  for (const p of order) {
    if (freed >= needBytes) break;
    out.push(p.id);
    freed += p.diskBytes;
  }
  return freed >= needBytes ? out : [];
}
