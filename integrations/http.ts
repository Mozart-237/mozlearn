// Client HTTP commun à toutes les connexions externes (serveur MozLearn, paiements, SMS...).
// Le serveur n'existe pas encore : sans `apiUrl` configuré, tout appel échoue proprement en 'unavailable'
// et l'application bascule sur son mode local / simulation.
import Constants from 'expo-constants';

export type ApiErrorCode = 'network' | 'unavailable' | 'unauthorized' | 'rate_limited' | 'invalid' | 'unknown';

export class ApiError extends Error {
  code: ApiErrorCode;
  status: number;
  constructor(code: ApiErrorCode, status = 0) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export function apiBaseUrl(): string {
  const extra = (Constants as { expoConfig?: { extra?: { apiUrl?: string } } }).expoConfig?.extra;
  return (extra?.apiUrl ?? '').replace(/\/+$/, '');
}

export function isBackendConfigured(): boolean {
  return apiBaseUrl().length > 0;
}

export type ApiRequest = { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown; token?: string; timeoutMs?: number };

export async function apiFetch<T>(path: string, req: ApiRequest = {}): Promise<T> {
  const base = apiBaseUrl();
  if (!base) throw new ApiError('unavailable');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 15000);
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: req.method ?? (req.body === undefined ? 'GET' : 'POST'),
      headers: {
        'Content-Type': 'application/json',
        ...(req.token ? { Authorization: `Bearer ${req.token}` } : {}),
      },
      body: req.body === undefined ? undefined : JSON.stringify(req.body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError('network');
  } finally {
    clearTimeout(timer);
  }
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;
  if (res.status === 401 || res.status === 403) throw new ApiError('unauthorized', res.status);
  if (res.status === 429) throw new ApiError('rate_limited', res.status);
  if (res.status === 400 || res.status === 422) throw new ApiError('invalid', res.status);
  if (res.status === 404 || res.status >= 500) throw new ApiError('unavailable', res.status);
  throw new ApiError('unknown', res.status);
}
