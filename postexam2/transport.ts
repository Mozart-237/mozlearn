// Lot b2 : mise en relation mentorat / alumni (contrat serveur ; simulation locale tant qu'aucun serveur).
import { apiFetch } from '../../integrations/http';

export type MentorRequest = { id: string; topic: string; school: string | null; message: string };
export type MentorReceipt = { id: string; status: 'queued'; simulated: boolean };
export interface MentorTransport { request(r: MentorRequest): Promise<MentorReceipt> }

/** Simulation : aucune personne n'est contactée. À libeller « simulation » à l'écran. */
export class MockMentorTransport implements MentorTransport {
  async request(r: MentorRequest): Promise<MentorReceipt> { return { id: r.id, status: 'queued', simulated: true }; }
}
export class HttpMentorTransport implements MentorTransport {
  private token?: string;
  constructor(token?: string) { this.token = token; }
  async request(r: MentorRequest): Promise<MentorReceipt> {
    const res = await apiFetch<{ id: string }>('/v1/mentoring/requests', { method: 'POST', body: r, token: this.token });
    return { id: res.id, status: 'queued', simulated: false };
  }
}
export function validateMentorRequest(r: { topic: string; message: string }): 'topic' | 'message' | null {
  if (!r.topic.trim()) return 'topic';
  if (r.message.trim().length < 10) return 'message';
  return null;
}
