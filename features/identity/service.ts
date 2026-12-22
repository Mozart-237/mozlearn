// Colle l'application (jeton, appareil, transport) aux fonctions pures et aux dépôts du lot a1.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { isBackendConfigured } from '../../integrations/http';
import { getDeviceId } from '../../sync/queue';
import { getSetting, setSetting } from '../../db/settings';
import { TOKEN_KEY } from '../privacy/repository';
import {
  createHttpIdentityTransport, createMockIdentityTransport, IdentityError,
  NoSocialSdk, SimulatedSocial,
  type IdentityTransport, type SocialTokenProvider,
} from './transport';
import { applyRemoteSessions, recordCurrentSession } from './securityRepository';
import { DEFAULT_SESSION_LIMIT } from './sessions';

// Serveur configuré → Http. Sinon → simulation, clairement affichée dans les écrans.
export function getIdentityTransport(): IdentityTransport {
  return isBackendConfigured() ? createHttpIdentityTransport() : createMockIdentityTransport();
}

// Aucun SDK Google/Facebook n'est installé : en simulation on fabrique un jeton de test, sinon « indisponible ».
export function getSocialProvider(transport: IdentityTransport): SocialTokenProvider {
  return transport.simulated ? SimulatedSocial : NoSocialSdk;
}

export async function readToken(): Promise<string | null> {
  try { return await SecureStore.getItemAsync(TOKEN_KEY); } catch { return null; }
}
export async function storeToken(token: string): Promise<void> { await SecureStore.setItemAsync(TOKEN_KEY, token); }
export async function clearToken(): Promise<void> {
  try { await SecureStore.deleteItemAsync(TOKEN_KEY); } catch { /* aucun jeton */ }
}

export function deviceLabel(): { label: string; platform: string } {
  const platform = Platform.OS;
  const name = platform === 'ios' ? 'iPhone / iPad' : platform === 'android' ? 'Android' : 'Web';
  return { label: name, platform };
}

// Enregistre cette session (localement, puis auprès du serveur s'il existe) et lit la limite annoncée.
export async function registerThisDevice(db: SQLiteDatabase, userId: string, transport: IdentityTransport): Promise<{ limit: number; synced: boolean }> {
  const deviceId = await getDeviceId(db);
  const { label, platform } = deviceLabel();
  let remoteSessionId: string | null = null;
  let limit = DEFAULT_SESSION_LIMIT;
  let synced = false;
  const token = transport.simulated ? null : await readToken();
  if (token) {
    try {
      const r = await transport.registerSession(token, { deviceId, label, platform });
      remoteSessionId = r.sessionId;
      if (r.limit) limit = r.limit;
      synced = true;
    } catch { /* hors ligne : l'état local suffit pour l'instant */ }
  }
  await recordCurrentSession(db, { userId, deviceId, label, platform, remoteSessionId });
  if (limit !== DEFAULT_SESSION_LIMIT) await setSetting(db, 'a1_session_limit', String(limit));
  return { limit, synced };
}

export async function sessionLimit(db: SQLiteDatabase): Promise<number> {
  const n = Number(await getSetting(db, 'a1_session_limit'));
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_SESSION_LIMIT;
}

// Tire la liste des sessions du serveur ; si cet appareil a été déconnecté à distance, le jeton est effacé
// (les données locales restent sur l'appareil).
export async function refreshSessions(db: SQLiteDatabase, userId: string, transport: IdentityTransport): Promise<'ok' | 'revoked' | 'offline'> {
  const token = await readToken();
  if (!token || transport.simulated) return 'offline';
  try {
    const deviceId = await getDeviceId(db);
    const { sessions, limit } = await transport.listSessions(token);
    if (limit) await setSetting(db, 'a1_session_limit', String(limit));
    const { currentRevoked } = await applyRemoteSessions(db, userId, sessions, deviceId);
    if (currentRevoked) {
      await clearToken();
      await setSetting(db, 'a1_signed_out_remotely', String(Date.now()));
      return 'revoked';
    }
    return 'ok';
  } catch (e) {
    if (e instanceof IdentityError && e.code === 'unauthorized') {
      await clearToken();
      return 'revoked';
    }
    return 'offline';
  }
}
