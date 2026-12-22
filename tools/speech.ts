// Lot c3 : mode audio (lecture à voix haute). Aucun paquet vocal n'est installable (expo-speech interdit) :
// on définit l'interface SpeechTransport, une implémentation « indisponible » (par défaut, honnête) et une
// implémentation « simulation » (minuterie, aucun son) qui permet de tester la file et les préférences.
// Un adaptateur réel (expo-speech) pourra se brancher plus tard en implémentant SpeechTransport.
export type SpeechVoice = { id: string; label: string; lang: string };
export type Utterance = { text: string; rate: number; voiceId: string | null; lang: string };

export interface SpeechTransport {
  readonly kind: 'unavailable' | 'simulation' | 'device';
  isAvailable(): Promise<boolean>;
  voices(): Promise<SpeechVoice[]>;
  /** Résout quand l'énoncé est terminé ou interrompu ; rejette avec SpeechUnavailableError si le service manque. */
  speak(u: Utterance): Promise<void>;
  stop(): void;
}

export class SpeechUnavailableError extends Error {
  constructor() { super('speech_unavailable'); }
}

export class UnavailableSpeechTransport implements SpeechTransport {
  readonly kind = 'unavailable' as const;
  async isAvailable() { return false; }
  async voices(): Promise<SpeechVoice[]> { return []; }
  async speak(): Promise<void> { throw new SpeechUnavailableError(); }
  stop() {}
}

/** Simulation : attend une durée proportionnelle au texte (≈ 14 caractères/s à vitesse 1), n'émet aucun son. */
export class SimulatedSpeechTransport implements SpeechTransport {
  readonly kind = 'simulation' as const;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private release: (() => void) | null = null;
  private speedUp: number;
  constructor(speedUp = 1) { this.speedUp = speedUp; }
  async isAvailable() { return true; }
  async voices(): Promise<SpeechVoice[]> {
    return [{ id: 'sim_a', label: 'Simulation A', lang: 'fr' }, { id: 'sim_b', label: 'Simulation B', lang: 'fr' }];
  }
  speak(u: Utterance): Promise<void> {
    const ms = Math.max(50, (u.text.length / 14 / Math.max(0.25, u.rate)) * 1000 / this.speedUp);
    return new Promise((resolve) => {
      this.release = resolve;
      this.timer = setTimeout(() => { this.timer = null; this.release = null; resolve(); }, ms);
    });
  }
  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const r = this.release; this.release = null;
    if (r) r();
  }
}

export type SpeechPrefs = { rate: number; voiceId: string | null };
export const DEFAULT_SPEECH_PREFS: SpeechPrefs = { rate: 1, voiceId: null };
export const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export function sanitizeSpeechPrefs(p: Partial<SpeechPrefs>): SpeechPrefs {
  const r = Number(p.rate);
  const rate = Number.isFinite(r) ? Math.min(2, Math.max(0.5, Math.round(r * 100) / 100)) : 1;
  return { rate, voiceId: typeof p.voiceId === 'string' && p.voiceId ? p.voiceId : null };
}

/** Découpe un texte en phrases (≤ maxLen caractères) pour une lecture interruptible. */
export function chunkText(text: string, maxLen = 220): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?؟…]+[.!?؟…]*\s*/g) ?? [clean];
  const out: string[] = [];
  for (const s0 of sentences) {
    let s = s0.trim();
    while (s.length > maxLen) {
      let cut = s.lastIndexOf(' ', maxLen);
      if (cut < maxLen / 2) cut = maxLen;
      out.push(s.slice(0, cut).trim());
      s = s.slice(cut).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

export type QueueStatus = 'idle' | 'playing' | 'paused' | 'finished' | 'unavailable';
export type QueueSnapshot = { status: QueueStatus; index: number; total: number };

/** File de lecture : lecture séquentielle, pause (reprend à la phrase en cours), changement de vitesse/voix à la volée. */
export class SpeechQueue {
  private chunks: string[] = [];
  private index = 0;
  private status: QueueStatus = 'idle';
  private gen = 0;
  private listeners = new Set<(s: QueueSnapshot) => void>();
  private transport: SpeechTransport;
  private prefs: SpeechPrefs;
  private lang: string;
  constructor(transport: SpeechTransport, prefs: SpeechPrefs = DEFAULT_SPEECH_PREFS, lang = 'fr') { this.transport = transport; this.prefs = prefs; this.lang = lang; }

  snapshot(): QueueSnapshot { return { status: this.status, index: this.index, total: this.chunks.length }; }
  subscribe(fn: (s: QueueSnapshot) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit() { const s = this.snapshot(); this.listeners.forEach((f) => f(s)); }
  setPrefs(p: SpeechPrefs) { this.prefs = p; }
  load(text: string) { this.stop(); this.chunks = chunkText(text); this.index = 0; this.status = 'idle'; this.emit(); }

  async play(): Promise<void> {
    if (!this.chunks.length) return;
    if (this.status === 'playing') return;
    if (this.status === 'finished') this.index = 0;
    const myGen = (this.gen += 1);
    this.status = 'playing'; this.emit();
    while (this.index < this.chunks.length && this.gen === myGen) {
      try {
        await this.transport.speak({ text: this.chunks[this.index], rate: this.prefs.rate, voiceId: this.prefs.voiceId, lang: this.lang });
      } catch {
        if (this.gen === myGen) { this.status = 'unavailable'; this.emit(); }
        return;
      }
      if (this.gen !== myGen) return; // interrompu (pause/stop) : l'index n'avance pas
      this.index += 1; this.emit();
    }
    if (this.gen === myGen) { this.status = 'finished'; this.emit(); }
  }
  pause() {
    if (this.status !== 'playing') return;
    this.gen += 1; this.status = 'paused'; this.transport.stop(); this.emit();
  }
  stop() {
    this.gen += 1; this.transport.stop(); this.index = 0;
    if (this.status !== 'unavailable') this.status = 'idle';
    this.emit();
  }
  skip(delta: number) {
    const was = this.status === 'playing';
    this.gen += 1; this.transport.stop();
    this.index = Math.min(Math.max(0, this.index + delta), Math.max(0, this.chunks.length - 1));
    this.status = 'paused'; this.emit();
    if (was) void this.play();
  }
}
