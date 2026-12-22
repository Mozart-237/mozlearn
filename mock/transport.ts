// Contrat avec le futur serveur : sessions nationales planifiées et classement. Voir docs/api/d1.md.
// Tant que le serveur n'existe pas, l'implémentation « simulation » ne renvoie AUCUNE donnée inventée.
import { apiFetch } from '../../integrations/http';

export type ScheduledSession = { id: string; examId: string; startsAt: string; endsAt: string; registered: boolean };
export type RemoteRanking = { rank: number; participants: number; percentile: number; computedAt: string };

export interface MockSessionTransport {
  readonly simulated: boolean;
  listScheduled(examId: string): Promise<ScheduledSession[]>;
  submitResult(sessionId: string, remoteSessionId: string, payload: { average: number; papers: { paperId: string; grade: number }[] }): Promise<void>;
  fetchRanking(remoteSessionId: string): Promise<RemoteRanking | null>;
}

export class MockSessionTransportSimulation implements MockSessionTransport {
  readonly simulated = true;
  async listScheduled(): Promise<ScheduledSession[]> { return []; }
  async submitResult(): Promise<void> { /* rien n'est envoyé : simulation */ }
  async fetchRanking(): Promise<RemoteRanking | null> { return null; }
}

export class MockSessionTransportHttp implements MockSessionTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) {
    this.token = token;
  }
  listScheduled(examId: string) {
    return apiFetch<ScheduledSession[]>(`/v1/mock/sessions?exam=${encodeURIComponent(examId)}`, { token: this.token });
  }
  async submitResult(sessionId: string, remoteSessionId: string, payload: { average: number; papers: { paperId: string; grade: number }[] }) {
    await apiFetch<void>(`/v1/mock/sessions/${encodeURIComponent(remoteSessionId)}/results`, { method: 'POST', token: this.token, body: { clientSessionId: sessionId, ...payload } });
  }
  fetchRanking(remoteSessionId: string) {
    return apiFetch<RemoteRanking | null>(`/v1/mock/sessions/${encodeURIComponent(remoteSessionId)}/ranking`, { token: this.token });
  }
}
