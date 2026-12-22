// Contrat avec le futur serveur de contenus : catalogue de packs + téléchargement d'un pack (JSON).
// Le lot h (hors-ligne) gère le téléchargement ; ce lot fournit le format (docs/PACK_FORMAT.md) et l'import.
import { ApiError, apiFetch } from '../../integrations/http';
import { buildIseDemoPack } from '../../data/packs/iseDemo';

export type PackManifest = { id: string; version: number; title: string; lang: string; scope: { exam?: string; subject: string }; sizeBytes?: number; checksum?: string; reviewed: boolean };

export interface PackTransport {
  /** true = données de démonstration locales, rien ne vient d'un serveur */
  readonly simulated: boolean;
  listPacks(filter?: { exam?: string; lang?: string }): Promise<PackManifest[]>;
  fetchPack(id: string, version?: number): Promise<unknown>;
}

export const mockPackTransport: PackTransport = {
  simulated: true,
  async listPacks() {
    const p = buildIseDemoPack();
    return [{ id: p.id, version: p.version, title: p.title, lang: p.lang, scope: p.scope, reviewed: false }];
  },
  async fetchPack(id) {
    const p = buildIseDemoPack();
    if (id !== p.id) throw new ApiError('unavailable', 404);
    return p;
  },
};

export const httpPackTransport: PackTransport = {
  simulated: false,
  async listPacks(filter) {
    const q = new URLSearchParams();
    if (filter?.exam) q.set('exam', filter.exam);
    if (filter?.lang) q.set('lang', filter.lang);
    const r = await apiFetch<{ packs: PackManifest[] }>(`/v1/content/packs${q.toString() ? `?${q}` : ''}`);
    return r.packs;
  },
  fetchPack(id, version) {
    return apiFetch<unknown>(`/v1/content/packs/${encodeURIComponent(id)}${version ? `?version=${version}` : ''}`);
  },
};
