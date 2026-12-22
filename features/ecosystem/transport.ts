// Contrat serveur de l'écosystème (docs/api/g3.md). Mock = SIMULATION : aucun partenaire, aucune annonce, rien n'est enregistré.
import { apiFetch, isBackendConfigured } from '../../integrations/http';

export type RemotePartner = { id: string; name: string; kind: string; url: string | null };
export type RemoteListing = { id: string; title: string; author: string; packId: string | null; priceAmount: number | null; priceCurrency: string | null };
export type EcoPush = { simulated: boolean; accepted: string[] };

export interface EcosystemTransport {
  readonly simulated: boolean;
  fetchPartners(): Promise<{ simulated: boolean; partners: RemotePartner[] }>;
  fetchListings(): Promise<{ simulated: boolean; listings: RemoteListing[] }>;
  pushWebhooks(items: Record<string, unknown>[]): Promise<EcoPush>;
  pushSso(items: Record<string, unknown>[]): Promise<EcoPush>;
}
export class MockEcosystemTransport implements EcosystemTransport {
  readonly simulated = true;
  async fetchPartners() { return { simulated: true, partners: [] as RemotePartner[] }; }
  async fetchListings() { return { simulated: true, listings: [] as RemoteListing[] }; }
  async pushWebhooks(): Promise<EcoPush> { return { simulated: true, accepted: [] }; }
  async pushSso(): Promise<EcoPush> { return { simulated: true, accepted: [] }; }
}
export class HttpEcosystemTransport implements EcosystemTransport {
  readonly simulated = false;
  private token?: string;
  constructor(token?: string) { this.token = token; }
  fetchPartners() { return apiFetch<{ simulated: boolean; partners: RemotePartner[] }>('/ecosystem/partners', { token: this.token }); }
  fetchListings() { return apiFetch<{ simulated: boolean; listings: RemoteListing[] }>('/ecosystem/marketplace', { token: this.token }); }
  pushWebhooks(items: Record<string, unknown>[]) { return apiFetch<EcoPush>('/ecosystem/webhooks', { body: { items }, token: this.token }); }
  pushSso(items: Record<string, unknown>[]) { return apiFetch<EcoPush>('/ecosystem/sso', { body: { items }, token: this.token }); }
}
export function createEcosystemTransport(token?: string): EcosystemTransport {
  return isBackendConfigured() ? new HttpEcosystemTransport(token) : new MockEcosystemTransport();
}
