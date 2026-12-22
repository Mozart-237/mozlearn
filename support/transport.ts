// Contrat serveur du support (docs/api/j2.md). Mock = SIMULATION : aucun ticket n'est réellement transmis.
import { apiFetch, isBackendConfigured } from '../../integrations/http';
import { isServiceState, type ServiceStatus } from './logic';

export type TicketPayload = { id: string; category: string; subject: string; body: string; report: string | null };
export type SubmitResult = { simulated: boolean; accepted: boolean; ref: string | null };

export interface SupportTransport {
  readonly simulated: boolean;
  submitTicket(t: TicketPayload): Promise<SubmitResult>;
  fetchStatus(): Promise<ServiceStatus>;
}
export class MockSupportTransport implements SupportTransport {
  readonly simulated = true;
  async submitTicket(): Promise<SubmitResult> { return { simulated: true, accepted: false, ref: null }; }
  async fetchStatus(): Promise<ServiceStatus> { return { simulated: true, state: 'unknown', message: null, updatedAt: null }; }
}
export class HttpSupportTransport implements SupportTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  async submitTicket(t: TicketPayload): Promise<SubmitResult> {
    const r = await apiFetch<{ ref?: string }>('/support/tickets', { body: t, token: this.token });
    return { simulated: false, accepted: true, ref: r.ref ?? null };
  }
  async fetchStatus(): Promise<ServiceStatus> {
    const r = await apiFetch<{ state?: string; message?: string; updatedAt?: number }>('/status', { token: this.token });
    return { simulated: false, state: isServiceState(r.state) ? r.state : 'unknown', message: r.message ?? null, updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : null };
  }
}
export function createSupportTransport(token?: string): SupportTransport {
  return isBackendConfigured() ? new HttpSupportTransport(token) : new MockSupportTransport();
}
