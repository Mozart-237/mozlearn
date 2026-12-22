import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import type { SQLiteDatabase } from 'expo-sqlite';
import { setSetting } from '../../db/settings';
import { getSetting } from '../../db/settings';
import { TOKEN_KEY } from '../privacy/repository';
import { enqueueChange } from '../../sync/queue';
import { createHttpAuthTransport, type AuthTransport } from './transport';

// URL du serveur : app.json -> expo.extra.apiUrl. Absente tant que le serveur n'existe pas.
export function getAuthTransport(): AuthTransport | null {
  const url = (Constants.expoConfig?.extra as { apiUrl?: unknown } | undefined)?.apiUrl;
  return typeof url === 'string' && url.startsWith('http') ? createHttpAuthTransport(url) : null;
}

// Appelé après un code correct : garde le jeton en lieu sûr et relie le numéro au profil
export async function attachVerifiedPhone(
  db: SQLiteDatabase,
  phone: string,
  remoteId: string,
  token: string,
): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  const now = Date.now();
  const userId = await getSetting(db, 'current_user_id');
  await db.withTransactionAsync(async () => {
    await setSetting(db, 'remote_id', remoteId);
    if (!userId) return; // récupération sur un appareil neuf : la synchronisation rapatriera le profil
    await db.runAsync(
      'UPDATE users SET phone = ?, phone_verified_at = ?, remote_id = ?, updated_at = ? WHERE id = ?',
      [phone, now, remoteId, now, userId],
    );
    const record = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM users WHERE id = ?', [userId]);
    if (record) await enqueueChange(db, 'users', userId, 'upsert', record, now);
  });
}
