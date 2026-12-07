// Contrat entre l'application et le futur serveur d'authentification.
// Aucun import : le serveur n'existe pas encore, il suffira de respecter ces routes.
//
//   POST {apiUrl}/v1/auth/otp/request  { phone, channel }   -> 200 { retryAfterSec }
//                                                              429 trop de demandes
//   POST {apiUrl}/v1/auth/otp/verify   { phone, code }      -> 200 { remoteId, token, isNewAccount }
//                                                              400/401 code faux ou expiré

export type OtpChannel = 'sms' | 'whatsapp';

export type AuthErrorCode =
  | 'network'
  | 'invalid_code'
  | 'rate_limited'
  | 'unavailable'
  | 'unknown';

export class AuthError extends Error {
  code: AuthErrorCode;
  constructor(code: AuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'AuthError';
    this.code = code;
  }
}

export type OtpRequestResult = { retryAfterSec: number };
export type OtpVerifyResult = { remoteId: string; token: string; isNewAccount: boolean };

export interface AuthTransport {
  requestOtp(phone: string, channel: OtpChannel): Promise<OtpRequestResult>;
  verifyOtp(phone: string, code: string): Promise<OtpVerifyResult>;
}

type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal?: unknown },
) => Promise<{ status: number; ok: boolean; json(): Promise<unknown> }>;

export function createHttpAuthTransport(
  baseUrl: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
  timeoutMs: number = 15000,
): AuthTransport {
  const root = baseUrl.replace(/\/+$/, '');

  async function post(path: string, body: unknown) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchImpl(`${root}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new AuthError('network');
    } finally {
      clearTimeout(timer);
    }
  }

  function fail(status: number): never {
    if (status === 429) throw new AuthError('rate_limited');
    if (status === 400 || status === 401 || status === 403) throw new AuthError('invalid_code');
    if (status === 404 || status >= 500) throw new AuthError('unavailable');
    throw new AuthError('unknown', `http_${status}`);
  }

  return {
    async requestOtp(phone, channel) {
      const res = await post('/v1/auth/otp/request', { phone, channel });
      if (!res.ok) fail(res.status);
      const data = (await res.json()) as { retryAfterSec?: unknown };
      return { retryAfterSec: typeof data.retryAfterSec === 'number' ? data.retryAfterSec : 60 };
    },
    async verifyOtp(phone, code) {
      const res = await post('/v1/auth/otp/verify', { phone, code });
      if (!res.ok) fail(res.status);
      const data = (await res.json()) as Partial<OtpVerifyResult>;
      if (typeof data.remoteId !== 'string' || typeof data.token !== 'string') {
        throw new AuthError('unknown', 'bad_response');
      }
      return { remoteId: data.remoteId, token: data.token, isNewAccount: data.isNewAccount === true };
    },
  };
}
