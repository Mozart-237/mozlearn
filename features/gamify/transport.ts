// Lot c2 : classement et récompenses (contrat serveur). Le Mock ne montre que la personne elle-même : aucun autre joueur ni récompense n'est inventé.
import { apiFetch } from '../../integrations/http';
import type { GamifyTransport, RankEntry, Reward } from './logic';

export class MockGamifyTransport implements GamifyTransport {
  async leaderboard(self: { label: string; xp: number }) { return { entries: [{ rank: 1, label: self.label, xp: self.xp, self: true }] as RankEntry[], simulated: true }; }
  async rewards() { return { rewards: [] as Reward[], simulated: true }; }
}
export class HttpGamifyTransport implements GamifyTransport {
  private token?: string;
  constructor(token?: string) { this.token = token; }
  async leaderboard(self: { label: string; xp: number }) {
    const r = await apiFetch<{ entries: { rank: number; label: string; xp: number; self: boolean }[] }>(`/v1/gamify/leaderboard?xp=${self.xp}`, { token: this.token });
    return { entries: r.entries, simulated: false };
  }
  async rewards() {
    const r = await apiFetch<{ rewards: Reward[] }>('/v1/gamify/rewards', { token: this.token });
    return { rewards: r.rewards, simulated: false };
  }
}
