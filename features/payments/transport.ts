// Contrats serveur des paiements (docs/api/i.md). Mock = SIMULATION : aucun argent ne bouge, aucun reçu signé n'est produit.
import { apiFetch, isBackendConfigured } from '../../integrations/http';
import type { Method, PaymentState, PlanRow } from './logic';

export type InitiateInput = { idemKey: string; paymentId: string; planId: string; method: Method; operator: string | null; phone: string | null; payerKind: 'self' | 'third_party' };
export type InitiateResult = { simulated: boolean; externalRef: string | null; state: 'pending' | 'failed'; error?: string };
export type StatusResult = { simulated: boolean; state: PaymentState | 'unknown'; receipt: unknown | null };

export interface PaymentTransport {
  readonly simulated: boolean;
  initiate(input: InitiateInput): Promise<InitiateResult>;
  status(externalRef: string, paymentId: string): Promise<StatusResult>;
  cancel(externalRef: string, paymentId: string): Promise<{ simulated: boolean; cancelled: boolean }>;
}
export class MockPaymentTransport implements PaymentTransport {
  readonly simulated = true;
  async initiate(i: InitiateInput): Promise<InitiateResult> { return { simulated: true, externalRef: `sim_${i.idemKey}`, state: 'pending' }; }
  // La simulation « confirme » sans reçu signé : l'app n'accorde aucun droit hors mode démo explicite.
  async status(): Promise<StatusResult> { return { simulated: true, state: 'confirmed', receipt: null }; }
  async cancel() { return { simulated: true, cancelled: true }; }
}
export class HttpPaymentTransport implements PaymentTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  initiate(i: InitiateInput) { return apiFetch<InitiateResult>('/payments', { body: i, token: this.token }); }
  status(ref: string, id: string) { return apiFetch<StatusResult>(`/payments/${encodeURIComponent(id)}?ref=${encodeURIComponent(ref)}`, { token: this.token }); }
  cancel(ref: string, id: string) { return apiFetch<{ simulated: boolean; cancelled: boolean }>(`/payments/${encodeURIComponent(id)}/cancel`, { body: { ref }, token: this.token }); }
}
export function createPaymentTransport(token?: string): PaymentTransport {
  return isBackendConfigured() ? new HttpPaymentTransport(token) : new MockPaymentTransport();
}

export interface PlanCatalogTransport {
  readonly simulated: boolean;
  fetchPlans(country: string | null): Promise<{ simulated: boolean; plans: unknown[] }>;
}
export class MockPlanCatalogTransport implements PlanCatalogTransport {
  readonly simulated = true;
  async fetchPlans() { return { simulated: true, plans: [] as unknown[] }; }
}
export class HttpPlanCatalogTransport implements PlanCatalogTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  fetchPlans(country: string | null) { return apiFetch<{ simulated: boolean; plans: unknown[] }>(`/plans${country ? `?country=${encodeURIComponent(country)}` : ''}`, { token: this.token }); }
}
export function createPlanCatalogTransport(token?: string): PlanCatalogTransport {
  return isBackendConfigured() ? new HttpPlanCatalogTransport(token) : new MockPlanCatalogTransport();
}

// Codes promo, essai gratuit, remboursements : validés/décidés par le serveur.
export type PromoResult = { simulated: boolean; valid: boolean; label: string | null; trial: boolean; reason?: string };
export interface BillingTransport {
  readonly simulated: boolean;
  validatePromo(code: string): Promise<PromoResult>;
  requestRefund(paymentId: string, reason: string): Promise<{ simulated: boolean; accepted: boolean }>;
}
export class MockBillingTransport implements BillingTransport {
  readonly simulated = true;
  async validatePromo(): Promise<PromoResult> { return { simulated: true, valid: false, label: null, trial: false, reason: 'simulation' }; }
  async requestRefund() { return { simulated: true, accepted: false }; }
}
export class HttpBillingTransport implements BillingTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  validatePromo(code: string) { return apiFetch<PromoResult>('/promos/validate', { body: { code }, token: this.token }); }
  requestRefund(paymentId: string, reason: string) { return apiFetch<{ simulated: boolean; accepted: boolean }>(`/payments/${encodeURIComponent(paymentId)}/refund`, { body: { reason }, token: this.token }); }
}
export function createBillingTransport(token?: string): BillingTransport {
  return isBackendConfigured() ? new HttpBillingTransport(token) : new MockBillingTransport();
}
export type { PlanRow };
