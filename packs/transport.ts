// Transport des packs : Mock « simulation » (packs factices générés localement) et Http (serveur futur).
import { apiFetch, ApiError } from '../../integrations/http';
import { packChecksum } from './manager';
import { PackError, type Hasher, type PackManifest, type PackMeta, type PackTransport, type RangeResult } from './types';

const enc = new TextEncoder();

/** Octets déterministes (suite pseudo-aléatoire) : contenu de remplissage factice, jamais un vrai document. */
export function fillerBytes(seed: number, length: number): Uint8Array {
  const out = new Uint8Array(length);
  let x = (seed * 2654435761) >>> 0 || 1;
  for (let i = 0; i < length; i++) {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    out[i] = x & 255;
  }
  return out;
}

export type DemoPackSpec = {
  id: string; title: string; examId: string; subject: string; stars: number; priority: number; version: number;
  fillerBytes: number; lang?: string;
};

/** Pack factice : un JSON `mozlearn-pack` valide (contenu [Exemple], IA, non relu) + un fichier de remplissage. */
export function buildDemoFiles(spec: DemoPackSpec): Record<string, Uint8Array> {
  const pack = {
    format: 'mozlearn-pack', schema: 1, id: spec.id, version: spec.version, lang: spec.lang ?? 'fr',
    title: `[Exemple] ${spec.title}`,
    scope: { subject: spec.subject, exam: spec.examId },
    generated: { by: 'ai', model: 'simulation', date: '2026-01-01' },
    reviewed: 0,
    topics: [{ id: `${spec.id}_demo`, subject: spec.subject, name: `[Exemple] ${spec.title}` }],
    lessons: [{ id: `${spec.id}-l1`, topic: `${spec.id}_demo`, title: `[Exemple] Leçon de démonstration`, format: 'latex',
      body: '\\section{Démonstration} Contenu factice de simulation, version ' + spec.version + '.', durationMin: 5, difficulty: 1 }],
  };
  return {
    'pack.json': enc.encode(JSON.stringify(pack)),
    'media/remplissage.bin': fillerBytes(spec.version * 31 + spec.id.length, spec.fillerBytes),
  };
}

const DEFAULT_SPECS: DemoPackSpec[] = [
  { id: 'demo-ise-maths', title: 'ISE — Mathématiques', examId: 'ise', subject: 'mathematiques', stars: 5, priority: 10, version: 1, fillerBytes: 300_000 },
  { id: 'demo-ise-stats', title: 'ISE — Statistiques', examId: 'ise', subject: 'mathematiques', stars: 5, priority: 20, version: 1, fillerBytes: 200_000 },
  { id: 'demo-fp-cult', title: 'Fonction publique — Culture générale', examId: 'fonction_publique', subject: 'mathematiques', stars: 4, priority: 30, version: 1, fillerBytes: 150_000 },
];

/** Transport de simulation : aucune connexion réelle. Tout pack porte `simulation: true`. */
export class MockPackTransport implements PackTransport {
  readonly simulation = true;
  specs: DemoPackSpec[];
  private files = new Map<string, Record<string, Uint8Array>>();
  private hash: Hasher;
  /** coupure programmable pour les tests : lève après N appels fetchRange */
  failAfter: number | null = null;
  calls: { path: string; start: number; end?: number }[] = [];
  constructor(hash: Hasher, specs: DemoPackSpec[] = DEFAULT_SPECS) {
    this.hash = hash;
    this.specs = specs.map((s) => ({ ...s }));
  }
  private filesOf(s: DemoPackSpec) {
    const k = `${s.id}@${s.version}`;
    let f = this.files.get(k);
    if (!f) { f = buildDemoFiles(s); this.files.set(k, f); }
    return f;
  }
  /** publie une nouvelle version (simulation d'une mise à jour serveur) ; `changeFiller` = modifie aussi le gros fichier */
  bump(id: string, changeFiller = false) {
    const s = this.specs.find((x) => x.id === id)!;
    const prev = this.filesOf(s);
    s.version += 1;
    const next = buildDemoFiles(s);
    if (!changeFiller) next['media/remplissage.bin'] = prev['media/remplissage.bin'];
    this.files.set(`${s.id}@${s.version}`, next);
  }
  async manifestOf(s: DemoPackSpec): Promise<PackManifest> {
    const f = this.filesOf(s);
    const files = [];
    for (const [path, bytes] of Object.entries(f)) files.push({ path, size: bytes.length, sha256: await this.hash(bytes) });
    return { id: s.id, version: s.version, main: 'pack.json', files, simulation: true };
  }
  async listPacks(): Promise<PackMeta[]> {
    const out: PackMeta[] = [];
    for (const s of this.specs) {
      const m = await this.manifestOf(s);
      out.push({
        id: s.id, scope: 'subject', scopeId: s.subject, examId: s.examId, title: `[Simulation] ${s.title}`, lang: s.lang ?? 'fr',
        version: s.version, sizeBytes: m.files.reduce((a, f) => a + f.size, 0), checksum: await packChecksum(m.files, this.hash),
        url: `simulation://packs/${s.id}`, includes: ['lessons', 'qcm'], updatedAt: '2026-01-01', priority: s.priority,
        stars: s.stars, simulation: true,
      });
    }
    return out;
  }
  async getManifest(packId: string): Promise<PackManifest> {
    const s = this.specs.find((x) => x.id === packId);
    if (!s) throw new PackError('unknown_pack');
    return this.manifestOf(s);
  }
  async fetchRange(packId: string, version: number, path: string, start: number, end?: number): Promise<RangeResult> {
    this.calls.push({ path, start, end });
    if (this.failAfter !== null) {
      if (this.failAfter <= 0) throw new PackError('transport', 'coupure simulée');
      this.failAfter -= 1;
    }
    const s = this.specs.find((x) => x.id === packId);
    const bytes = s ? this.files.get(`${packId}@${version}`)?.[path] : undefined;
    if (!bytes) throw new PackError('unknown_pack');
    return { bytes: bytes.slice(start, end ?? bytes.length), total: bytes.length };
  }
}

/** Transport HTTP : contrat dans docs/api/h.md. Les fichiers sont lus avec l'en-tête Range via `fetch` direct sur l'URL du serveur. */
export class HttpPackTransport implements PackTransport {
  readonly simulation = false;
  private token?: string;
  constructor(token?: string) {
    this.token = token;
  }
  async listPacks(): Promise<PackMeta[]> {
    try {
      const r = await apiFetch<{ packs: PackMeta[] }>('/v1/packs', { token: this.token });
      return r.packs;
    } catch (e) { throw toPackError(e); }
  }
  async getManifest(packId: string): Promise<PackManifest> {
    try { return await apiFetch<PackManifest>(`/v1/packs/${encodeURIComponent(packId)}/manifest`, { token: this.token }); }
    catch (e) { throw toPackError(e); }
  }
  async fetchRange(packId: string, version: number, path: string, start: number, end?: number): Promise<RangeResult> {
    const { apiBaseUrl } = await import('../../integrations/http');
    const base = apiBaseUrl();
    if (!base) throw new PackError('transport', 'serveur non configuré');
    const url = `${base}/v1/packs/${encodeURIComponent(packId)}/files/${path.split('/').map(encodeURIComponent).join('/')}?v=${version}`;
    let res: Response;
    try {
      res = await fetch(url, { headers: { Range: `bytes=${start}-${end === undefined ? '' : end - 1}`, ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) } });
    } catch { throw new PackError('transport', 'réseau'); }
    if (res.status !== 206 && res.status !== 200) throw new PackError('transport', `HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    // 200 = le serveur a ignoré Range : on découpe nous-mêmes
    const bytes = res.status === 200 ? buf.slice(start, end ?? buf.length) : buf;
    const cr = res.headers.get('Content-Range');
    const total = cr ? Number(cr.split('/')[1]) : res.status === 200 ? buf.length : start + buf.length;
    return { bytes, total };
  }
}

function toPackError(e: unknown): PackError {
  if (e instanceof PackError) return e;
  if (e instanceof ApiError) return new PackError(e.code === 'network' ? 'offline' : 'transport', e.code);
  return new PackError('transport', String(e));
}
