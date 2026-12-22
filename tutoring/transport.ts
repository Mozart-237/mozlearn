// Contrat serveur du tutorat (docs/api/g2.md). Mock = SIMULATION libellée : aucun tuteur, aucune confirmation,
// aucune salle de classe. Le statut de vérification d'un tuteur ne vient QUE du serveur.
import { apiFetch, isBackendConfigured } from '../../integrations/http';

export type RemoteTutor = { id: string; pseudonym: string; subjects: string[]; bio: string | null; rateAmount: number | null; rateCurrency: string | null; verification: 'unverified' | 'verified'; ratingAvg: number | null; ratingCount: number | null };
export type PushEntity = 'booking' | 'review' | 'message' | 'mentorship';
export type PushResult = { simulated: boolean; accepted: string[] };
export type ClassroomStatus = { available: boolean; simulated: boolean };

export interface TutoringTransport {
  readonly simulated: boolean;
  fetchTutors(subject?: string): Promise<{ simulated: boolean; tutors: RemoteTutor[] }>;
  push(entity: PushEntity, items: Record<string, unknown>[]): Promise<PushResult>;
  classroomStatus(): Promise<ClassroomStatus>;
}

export class MockTutoringTransport implements TutoringTransport {
  readonly simulated = true;
  async fetchTutors() { return { simulated: true, tutors: [] as RemoteTutor[] }; }
  async push(): Promise<PushResult> { return { simulated: true, accepted: [] }; }
  async classroomStatus(): Promise<ClassroomStatus> { return { available: false, simulated: true }; }
}

export class HttpTutoringTransport implements TutoringTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  fetchTutors(subject?: string) { return apiFetch<{ simulated: boolean; tutors: RemoteTutor[] }>(`/tutoring/tutors${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`, { token: this.token }); }
  push(entity: PushEntity, items: Record<string, unknown>[]) { return apiFetch<PushResult>(`/tutoring/${entity}s`, { body: { items }, token: this.token }); }
  classroomStatus() { return apiFetch<ClassroomStatus>('/tutoring/classroom/status', { token: this.token }); }
}

export function createTutoringTransport(token?: string): TutoringTransport {
  return isBackendConfigured() ? new HttpTutoringTransport(token) : new MockTutoringTransport();
}
