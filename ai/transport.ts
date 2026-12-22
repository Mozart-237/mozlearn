// Contrat serveur de l'assistant (voir docs/api/e.md). Deux implémentations :
//  - HttpAiTransport : serveur futur (POST /v1/ai/chat), réponse complète ou flux NDJSON ;
//  - LocalAiTransport (local.ts) : repli HONNÊTE sans IA, qui ne fait que citer le contenu déjà présent sur l'appareil.
import { ApiError, apiFetch, isBackendConfigured } from '../../integrations/http';
import type { SourceRef } from './guard';

export type AssistMode = 'qa' | 'step' | 'socratic' | 'rephrase';
export type AssistLevel = 'simple' | 'standard' | 'advanced';
export const ASSIST_MODES: AssistMode[] = ['qa', 'step', 'socratic', 'rephrase'];
export const ASSIST_LEVELS: AssistLevel[] = ['simple', 'standard', 'advanced'];

export type AiRequest = {
  query: string;            // déjà filtré et expurgé des données personnelles
  lang: 'fr' | 'en' | 'ar' | 'pt';
  mode: AssistMode;
  level: AssistLevel;
  context?: { kind: string; id: string } | null;
  history?: { role: 'user' | 'assistant'; content: string }[];
  minor: boolean;
};

export type AiNotice = 'local_only' | 'offline' | 'quota' | 'output_blocked' | 'no_match' | 'mode_unsupported' | 'socratic_withheld' | 'cached';
export type AiResponse = {
  text: string;
  sources: SourceRef[];
  /** true uniquement pour une réponse produite par un modèle (jamais pour le repli local) */
  aiGenerated: boolean;
  model: string | null;
  notices: AiNotice[];
};

export interface AiTransport {
  readonly kind: 'local' | 'http';
  /** true si l'appel quitte l'appareil (donc soumis aux quotas) */
  readonly remote: boolean;
  ask(req: AiRequest, onDelta?: (delta: string) => void): Promise<AiResponse>;
}

/** Lecture d'un flux NDJSON : une ligne = {"delta": "..."} ou {"done": true, "sources": [...], "model": "..."} */
export type StreamEvent = { delta?: string; done?: boolean; sources?: SourceRef[]; model?: string };
export class NdjsonParser {
  private buf = '';
  feed(chunk: string): StreamEvent[] {
    this.buf += chunk;
    const lines = this.buf.split('\n');
    this.buf = lines.pop() ?? '';
    const out: StreamEvent[] = [];
    for (const l of lines) {
      if (!l.trim()) continue;
      try { out.push(JSON.parse(l) as StreamEvent); } catch { /* ligne invalide ignorée */ }
    }
    return out;
  }
}

export function assembleStream(events: StreamEvent[]): { text: string; sources: SourceRef[]; model: string | null; done: boolean } {
  let text = ''; let sources: SourceRef[] = []; let model: string | null = null; let done = false;
  for (const e of events) {
    if (typeof e.delta === 'string') text += e.delta;
    if (e.done) { done = true; sources = Array.isArray(e.sources) ? e.sources : sources; model = e.model ?? model; }
  }
  return { text, sources, model, done };
}

type ServerAnswer = { text: string; sources?: SourceRef[]; model?: string };

export class HttpAiTransport implements AiTransport {
  readonly kind = 'http' as const;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  get remote(): boolean { return isBackendConfigured(); }
  async ask(req: AiRequest, onDelta?: (d: string) => void): Promise<AiResponse> {
    // apiFetch renvoie la réponse complète (pas de flux natif sous React Native) : le delta est émis en une fois.
    const r = await apiFetch<ServerAnswer>('/v1/ai/chat', { method: 'POST', token: this.token, body: req, timeoutMs: 30000 });
    if (!r || typeof r.text !== 'string') throw new ApiError('invalid');
    onDelta?.(r.text);
    return { text: r.text, sources: Array.isArray(r.sources) ? r.sources : [], aiGenerated: true, model: r.model ?? null, notices: [] };
  }
}

export async function sendReport(token: string | undefined, body: { messageId: string; reason: string; note?: string }): Promise<void> {
  await apiFetch('/v1/ai/reports', { method: 'POST', token, body });
}
