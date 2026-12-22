// Contrat serveur : correction par un tuteur ou un pair. Voir docs/api/d2.md.
// La simulation n'envoie rien et ne renvoie AUCUN retour inventé.
import { apiFetch } from '../../integrations/http';

export type ReviewChannel = 'tutor' | 'peer';
export type ReviewRequest = { essayId: string; channel: ReviewChannel; title: string; body: string; plan: string };
export type ReviewFeedback = { requestId: string; status: 'pending' | 'done'; comment?: string; score?: number; maxScore?: number; reviewedAt?: string };

export interface ReviewTransport {
  readonly simulated: boolean;
  /** true tant que la connexion serveur manque : la demande reste locale. */
  readonly blocked: boolean;
  submit(req: ReviewRequest): Promise<{ requestId: string }>;
  fetch(requestId: string): Promise<ReviewFeedback | null>;
}

export class ReviewTransportMock implements ReviewTransport {
  readonly simulated = true;
  readonly blocked = true;
  async submit(req: ReviewRequest) { return { requestId: `sim-${req.essayId}-${req.channel}` }; }
  async fetch(): Promise<ReviewFeedback | null> { return null; }
}

export class ReviewTransportHttp implements ReviewTransport {
  readonly simulated = false;
  readonly blocked = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  submit(req: ReviewRequest) {
    return apiFetch<{ requestId: string }>('/v1/reviews', { method: 'POST', token: this.token, body: req });
  }
  fetch(requestId: string) {
    return apiFetch<ReviewFeedback | null>(`/v1/reviews/${encodeURIComponent(requestId)}`, { token: this.token });
  }
}
