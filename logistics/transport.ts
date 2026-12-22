// Lot b2 : hébergement partenaire et itinéraire (contrat serveur ; simulation tant qu'aucun partenaire n'est connecté).
import { apiFetch } from '../../integrations/http';

export type PartnerOffer = { id: string; name: string; distanceNote: string | null; priceNote: string | null; contact: string | null };
export type PartnerSearch = { offers: PartnerOffer[]; simulated: boolean };
export interface LodgingPartnerTransport { search(center: string): Promise<PartnerSearch> }
/** Simulation : ne renvoie jamais d'offre (aucune n'est inventée). */
export class MockLodgingPartnerTransport implements LodgingPartnerTransport {
  async search(_center?: string): Promise<PartnerSearch> { return { offers: [], simulated: true }; }
}
export class HttpLodgingPartnerTransport implements LodgingPartnerTransport {
  private token?: string;
  constructor(token?: string) { this.token = token; }
  async search(center: string): Promise<PartnerSearch> {
    const r = await apiFetch<{ offers: PartnerOffer[] }>(`/v1/logistics/lodging?center=${encodeURIComponent(center)}`, { token: this.token });
    return { offers: r.offers, simulated: false };
  }
}
export type RouteEstimate = { minutes: number | null; simulated: boolean };
export interface RouteTransport { estimate(from: string, to: string): Promise<RouteEstimate> }
export class MockRouteTransport implements RouteTransport {
  async estimate(_from?: string, _to?: string): Promise<RouteEstimate> { return { minutes: null, simulated: true }; }
}
export class HttpRouteTransport implements RouteTransport {
  private token?: string;
  constructor(token?: string) { this.token = token; }
  async estimate(from: string, to: string): Promise<RouteEstimate> {
    const r = await apiFetch<{ minutes: number }>(`/v1/logistics/route?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token: this.token });
    return { minutes: r.minutes, simulated: false };
  }
}
