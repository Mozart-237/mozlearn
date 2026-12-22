// Enregistrement vocal : interface seulement (aucun paquet audio dans l'application : pas d'expo-av).
// Une implémentation native pourra être branchée plus tard ; aucune analyse d'élocution n'est simulée.
export type RecorderState = 'unavailable' | 'idle' | 'recording' | 'stopped';
export interface RecorderTransport {
  readonly available: boolean;
  start(): Promise<void>;
  stop(): Promise<{ uri: string; durationSec: number } | null>;
}
export class RecorderUnavailable implements RecorderTransport {
  readonly available = false;
  async start(): Promise<void> { throw new Error('recorder_unavailable'); }
  async stop(): Promise<null> { return null; }
}
