// Contrat entre l'application et le futur serveur d'identité (voir docs/api/a1.md).
// Deux implémentations : Http (serveur réel) et Mock (« simulation », hors ligne, rien n'est envoyé nulle part).
// Aucun SDK : la connexion Google / Facebook passe par l'interface SocialTokenProvider, branchée plus tard.
import { apiFetch, ApiError } from '../../integrations/http';
import { validateManifest, type LanguagePackManifest, type PackStrings } from './langpacks';

export type IdentityErrorCode =
  | 'network' | 'invalid_code' | 'rate_limited' | 'unavailable' | 'unsupported' | 'invalid' | 'unauthorized' | 'unknown';

export class IdentityError extends Error {
  code: IdentityErrorCode;
  constructor(code: IdentityErrorCode) {
    super(code);
    this.name = 'IdentityError';
    this.code = code;
  }
}

export type SocialProvider = 'google' | 'facebook';
export type SignInResult = { remoteId: string; token: string; isNewAccount: boolean; email?: string; displayName?: string };
export type RemoteSession = { id: string; deviceId: string; label: string; platform: string; createdAt: number; lastSeenAt: number; current: boolean };
export type DeviceInfo = { deviceId: string; label: string; platform: string };
export type ReferralAnswer = { status: 'accepted' | 'pending' | 'invalid' | 'own_code' | 'already_used' };
export type InstitutionJoin = { institutionId: string; name: string; role: 'student' | 'teacher' };

export interface IdentityTransport {
  /** vrai = rien n'est envoyé, les réponses sont fabriquées localement */
  readonly simulated: boolean;
  requestEmailCode(email: string): Promise<{ retryAfterSec: number }>;
  verifyEmailCode(email: string, code: string): Promise<SignInResult>;
  signInSocial(provider: SocialProvider, idToken: string): Promise<SignInResult>;
  requestGuardianConsent(input: { contact: string; kind: 'email' | 'phone'; guardianName: string; childLabel: string }): Promise<{ requestId: string; retryAfterSec: number }>;
  verifyGuardianConsent(requestId: string, code: string): Promise<{ verified: boolean }>;
  redeemReferral(code: string, token: string | null): Promise<ReferralAnswer>;
  registerSession(token: string, device: DeviceInfo): Promise<{ sessionId: string; limit: number | null }>;
  listSessions(token: string): Promise<{ sessions: RemoteSession[]; limit: number | null }>;
  revokeSession(token: string, sessionId: string): Promise<void>;
  revokeOtherSessions(token: string, keepSessionId: string): Promise<void>;
  joinInstitution(code: string, token: string | null): Promise<InstitutionJoin>;
  listLanguagePacks(): Promise<LanguagePackManifest[]>;
  downloadLanguagePack(code: string): Promise<{ manifest: LanguagePackManifest; strings: PackStrings }>;
}

// Récupère un jeton d'identité auprès de Google / Facebook. Aucun SDK n'est installé :
// l'implémentation par défaut dit honnêtement « indisponible ».
export interface SocialTokenProvider {
  isAvailable(provider: SocialProvider): boolean;
  getIdToken(provider: SocialProvider): Promise<string>;
}

export const NoSocialSdk: SocialTokenProvider = {
  isAvailable: () => false,
  async getIdToken() { throw new IdentityError('unsupported'); },
};

/** Jetons de simulation : acceptés uniquement par le Mock. */
export const SimulatedSocial: SocialTokenProvider = {
  isAvailable: () => true,
  async getIdToken(provider) { return `simulation:${provider}`; },
};

export const SIMULATION_CODE = '000000';

function randomId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function createMockIdentityTransport(): IdentityTransport {
  const fail = (code: IdentityErrorCode): never => { throw new IdentityError(code); };
  return {
    simulated: true,
    async requestEmailCode() { return { retryAfterSec: 30 }; },
    async verifyEmailCode(email, code) {
      if (code !== SIMULATION_CODE) return fail('invalid_code');
      return { remoteId: randomId('sim'), token: randomId('simtoken'), isNewAccount: true, email };
    },
    async signInSocial(provider, idToken) {
      if (idToken !== `simulation:${provider}`) return fail('invalid');
      return { remoteId: randomId('sim'), token: randomId('simtoken'), isNewAccount: true };
    },
    async requestGuardianConsent() { return { requestId: randomId('simreq'), retryAfterSec: 30 }; },
    async verifyGuardianConsent(_id, code) {
      if (code !== SIMULATION_CODE) return fail('invalid_code');
      return { verified: true };
    },
    // Le parrainage est vérifié par le serveur : en simulation il reste « en attente »
    async redeemReferral() { return { status: 'pending' }; },
    async registerSession() { return fail('unavailable'); },
    async listSessions() { return fail('unavailable'); },
    async revokeSession() { return fail('unavailable'); },
    async revokeOtherSessions() { return fail('unavailable'); },
    async joinInstitution() { return fail('unavailable'); },
    async listLanguagePacks() { return []; },
    async downloadLanguagePack() { return fail('unavailable'); },
  };
}

function mapError(e: unknown): never {
  if (e instanceof IdentityError) throw e;
  if (e instanceof ApiError) {
    const m: Record<string, IdentityErrorCode> = {
      network: 'network', unavailable: 'unavailable', unauthorized: 'unauthorized', rate_limited: 'rate_limited', invalid: 'invalid_code', unknown: 'unknown',
    };
    throw new IdentityError(m[e.code] ?? 'unknown');
  }
  throw new IdentityError('unknown');
}

type Fetcher = typeof apiFetch;

function asSignIn(data: Partial<SignInResult>): SignInResult {
  if (typeof data.remoteId !== 'string' || typeof data.token !== 'string') throw new IdentityError('unknown');
  return {
    remoteId: data.remoteId,
    token: data.token,
    isNewAccount: data.isNewAccount === true,
    email: typeof data.email === 'string' ? data.email : undefined,
    displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
  };
}

export function createHttpIdentityTransport(fetcher: Fetcher = apiFetch): IdentityTransport {
  const call = async <T>(path: string, req?: Parameters<Fetcher>[1]): Promise<T> => {
    try { return await fetcher<T>(path, req); } catch (e) { return mapError(e); }
  };
  const num = (v: unknown, d: number) => (typeof v === 'number' ? v : d);
  return {
    simulated: false,
    async requestEmailCode(email) {
      const r = await call<{ retryAfterSec?: number }>('/v1/identity/email/request', { body: { email } });
      return { retryAfterSec: num(r?.retryAfterSec, 60) };
    },
    async verifyEmailCode(email, code) {
      return asSignIn(await call<Partial<SignInResult>>('/v1/identity/email/verify', { body: { email, code } }));
    },
    async signInSocial(provider, idToken) {
      return asSignIn(await call<Partial<SignInResult>>('/v1/identity/social', { body: { provider, idToken } }));
    },
    async requestGuardianConsent(input) {
      const r = await call<{ requestId?: string; retryAfterSec?: number }>('/v1/identity/guardian/request', { body: input });
      if (typeof r?.requestId !== 'string') throw new IdentityError('unknown');
      return { requestId: r.requestId, retryAfterSec: num(r.retryAfterSec, 60) };
    },
    async verifyGuardianConsent(requestId, code) {
      const r = await call<{ verified?: boolean }>('/v1/identity/guardian/verify', { body: { requestId, code } });
      return { verified: r?.verified === true };
    },
    async redeemReferral(code, token) {
      const r = await call<{ status?: ReferralAnswer['status'] }>('/v1/identity/referral/redeem', { body: { code }, token: token ?? undefined });
      return { status: r?.status ?? 'pending' };
    },
    async registerSession(token, device) {
      const r = await call<{ sessionId?: string; limit?: number }>('/v1/identity/sessions', { body: device, token });
      if (typeof r?.sessionId !== 'string') throw new IdentityError('unknown');
      return { sessionId: r.sessionId, limit: typeof r.limit === 'number' ? r.limit : null };
    },
    async listSessions(token) {
      const r = await call<{ sessions?: RemoteSession[]; limit?: number }>('/v1/identity/sessions', { token });
      const list = Array.isArray(r?.sessions) ? r.sessions.filter((s) => typeof s?.id === 'string' && typeof s.deviceId === 'string') : [];
      return { sessions: list, limit: typeof r?.limit === 'number' ? r.limit : null };
    },
    async revokeSession(token, id) {
      await call<void>(`/v1/identity/sessions/${encodeURIComponent(id)}`, { method: 'DELETE', token });
    },
    async revokeOtherSessions(token, keep) {
      await call<void>('/v1/identity/sessions/revoke-others', { body: { keepSessionId: keep }, token });
    },
    async joinInstitution(code, token) {
      const r = await call<Partial<InstitutionJoin>>('/v1/identity/institutions/join', { body: { code }, token: token ?? undefined });
      if (typeof r?.institutionId !== 'string' || typeof r.name !== 'string') throw new IdentityError('unknown');
      return { institutionId: r.institutionId, name: r.name, role: r.role === 'teacher' ? 'teacher' : 'student' };
    },
    async listLanguagePacks() {
      const r = await call<{ packs?: unknown[] }>('/v1/identity/language-packs');
      return (Array.isArray(r?.packs) ? r.packs : []).map(validateManifest).filter((m): m is LanguagePackManifest => m !== null);
    },
    async downloadLanguagePack(code) {
      const r = await call<{ manifest?: unknown; strings?: PackStrings }>(`/v1/identity/language-packs/${encodeURIComponent(code)}`);
      const manifest = validateManifest(r?.manifest);
      if (!manifest || !r?.strings || typeof r.strings !== 'object') throw new IdentityError('unknown');
      return { manifest, strings: r.strings };
    },
  };
}
