// Contrat serveur de l'espace école (docs/api/g3.md). Le Mock est une SIMULATION libellée : il ne crée aucune classe côté
// serveur, ne renvoie aucun élève et aucune statistique. Les effectifs viennent uniquement du serveur, sous forme agrégée.
import { apiFetch, isBackendConfigured } from '../../integrations/http';

export type RemoteStat = { assignmentId: string; memberCount: number; doneCount: number; avgPercent: number | null };
export type SchoolPush = { simulated: boolean; accepted: string[] };
export type JoinResult = { simulated: boolean; status: 'pending' | 'joined' | 'unknown_code' };

export interface SchoolTransport {
  readonly simulated: boolean;
  pushClasses(items: Record<string, unknown>[]): Promise<SchoolPush>;
  pushAssignments(items: Record<string, unknown>[]): Promise<SchoolPush>;
  fetchAggregates(classId: string): Promise<{ simulated: boolean; stats: RemoteStat[] }>;
  joinClass(code: string): Promise<JoinResult>;
}

export class MockSchoolTransport implements SchoolTransport {
  readonly simulated = true;
  async pushClasses(): Promise<SchoolPush> { return { simulated: true, accepted: [] }; }
  async pushAssignments(): Promise<SchoolPush> { return { simulated: true, accepted: [] }; }
  async fetchAggregates() { return { simulated: true, stats: [] as RemoteStat[] }; }
  async joinClass(): Promise<JoinResult> { return { simulated: true, status: 'pending' }; }
}

export class HttpSchoolTransport implements SchoolTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  pushClasses(items: Record<string, unknown>[]) { return apiFetch<SchoolPush>('/school/classes', { body: { items }, token: this.token }); }
  pushAssignments(items: Record<string, unknown>[]) { return apiFetch<SchoolPush>('/school/assignments', { body: { items }, token: this.token }); }
  fetchAggregates(classId: string) { return apiFetch<{ simulated: boolean; stats: RemoteStat[] }>(`/school/classes/${encodeURIComponent(classId)}/aggregates`, { token: this.token }); }
  joinClass(code: string) { return apiFetch<JoinResult>('/school/join', { body: { code }, token: this.token }); }
}

export function createSchoolTransport(token?: string): SchoolTransport {
  return isBackendConfigured() ? new HttpSchoolTransport(token) : new MockSchoolTransport();
}
