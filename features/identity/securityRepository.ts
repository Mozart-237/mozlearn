import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../../db/settings';
import { newId } from '../../db/helpers';
import {
  checkPin, hashPin, isValidPinFormat, isWeakPin, PIN_ROUNDS,
  type PinCheck, type Sha256,
} from './pin';
import {
  analyzeAccess, overallLevel,
  type AccessEvent, type SessionInfo, type Signal,
} from './sessions';
import type { RemoteSession } from './transport';
import {
  measureCoverage, parsePackStrings, validateManifest,
  type LanguagePackManifest, type PackStrings,
} from './langpacks';

// ---------- PIN ----------
export type PinState = { hasPin: boolean; failed: number; lockedUntil: number; biometric: boolean };

export async function loadPinState(db: SQLiteDatabase, userId: string): Promise<PinState> {
  const r = await db.getFirstAsync<{ failed_count: number; locked_until: number; biometric: number }>(
    'SELECT failed_count, locked_until, biometric FROM a1_pin WHERE user_id = ?', [userId],
  );
  return r
    ? { hasPin: true, failed: r.failed_count, lockedUntil: r.locked_until, biometric: r.biometric === 1 }
    : { hasPin: false, failed: 0, lockedUntil: 0, biometric: false };
}

export type SetPinResult = 'ok' | 'format' | 'weak';

// `salt` est fourni par l'appelant (aléatoire en production, fixe dans les tests)
export async function setPin(db: SQLiteDatabase, sha: Sha256, userId: string, pin: string, salt: string, now: number = Date.now()): Promise<SetPinResult> {
  if (!isValidPinFormat(pin)) return 'format';
  if (isWeakPin(pin)) return 'weak';
  const hash = await hashPin(sha, pin, salt, PIN_ROUNDS);
  await db.runAsync(
    `INSERT INTO a1_pin (user_id, hash, salt, rounds, failed_count, locked_until, updated_at) VALUES (?, ?, ?, ?, 0, 0, ?)
     ON CONFLICT(user_id) DO UPDATE SET hash = excluded.hash, salt = excluded.salt, rounds = excluded.rounds,
       failed_count = 0, locked_until = 0, updated_at = excluded.updated_at`,
    [userId, hash, salt, PIN_ROUNDS, now],
  );
  return 'ok';
}

export type VerifyResult = PinCheck | { status: 'nopin' };

export async function verifyPin(db: SQLiteDatabase, sha: Sha256, userId: string, pin: string, now: number = Date.now()): Promise<VerifyResult> {
  const r = await db.getFirstAsync<{ hash: string; salt: string; rounds: number; failed_count: number; locked_until: number }>(
    'SELECT hash, salt, rounds, failed_count, locked_until FROM a1_pin WHERE user_id = ?', [userId],
  );
  if (!r) return { status: 'nopin' };
  const res = await checkPin(sha, pin, { hash: r.hash, salt: r.salt, rounds: r.rounds, failed: r.failed_count, lockedUntil: r.locked_until }, now);
  if (res.status !== 'locked') {
    await db.runAsync('UPDATE a1_pin SET failed_count = ?, locked_until = ? WHERE user_id = ?', [res.failed, res.lockedUntil, userId]);
    await logEvent(db, userId, res.status === 'ok' ? 'pin_ok' : 'pin_failed', null, now);
  }
  return res;
}

export async function removePin(db: SQLiteDatabase, sha: Sha256, userId: string, currentPin: string, now: number = Date.now()): Promise<VerifyResult> {
  const res = await verifyPin(db, sha, userId, currentPin, now);
  if (res.status === 'ok') await db.runAsync('DELETE FROM a1_pin WHERE user_id = ?', [userId]);
  return res;
}

export async function setBiometricPreference(db: SQLiteDatabase, userId: string, on: boolean): Promise<void> {
  await db.runAsync('UPDATE a1_pin SET biometric = ? WHERE user_id = ?', [on ? 1 : 0, userId]);
}

// ---------- Événements d'accès ----------
export async function logEvent(db: SQLiteDatabase, userId: string, kind: AccessEvent['kind'], deviceId: string | null, now: number = Date.now()): Promise<void> {
  await db.runAsync('INSERT INTO a1_access_events (user_id, device_id, kind, at) VALUES (?, ?, ?, ?)', [userId, deviceId, kind, now]);
  // On borne l'historique conservé sur l'appareil
  await db.runAsync(
    'DELETE FROM a1_access_events WHERE user_id = ? AND id NOT IN (SELECT id FROM a1_access_events WHERE user_id = ? ORDER BY id DESC LIMIT 500)',
    [userId, userId],
  );
}

export async function recentEvents(db: SQLiteDatabase, userId: string): Promise<AccessEvent[]> {
  const rows = await db.getAllAsync<{ kind: AccessEvent['kind']; device_id: string | null; at: number }>(
    'SELECT kind, device_id, at FROM a1_access_events WHERE user_id = ? ORDER BY at DESC LIMIT 200', [userId],
  );
  return rows.map((r) => ({ kind: r.kind, deviceId: r.device_id, at: r.at }));
}

// ---------- Sessions ----------
type SessionRow = {
  id: string; device_id: string; label: string; platform: string; remote: number;
  created_at: number; last_seen_at: number; revoked_at: number | null; is_current: number;
};

const toSession = (r: SessionRow): SessionInfo => ({
  id: r.id, deviceId: r.device_id, label: r.label, platform: r.platform,
  createdAt: r.created_at, lastSeenAt: r.last_seen_at, revokedAt: r.revoked_at, current: r.is_current === 1,
});

export async function listSessions(db: SQLiteDatabase, userId: string): Promise<SessionInfo[]> {
  const rows = await db.getAllAsync<SessionRow>(
    'SELECT * FROM a1_sessions WHERE user_id = ? ORDER BY is_current DESC, last_seen_at DESC', [userId],
  );
  return rows.map(toSession);
}

// Enregistre (ou rafraîchit) la session de CET appareil
export async function recordCurrentSession(
  db: SQLiteDatabase,
  s: { userId: string; deviceId: string; label: string; platform: string; remoteSessionId?: string | null; now?: number },
): Promise<string> {
  const now = s.now ?? Date.now();
  let id = s.remoteSessionId ?? `loc_${s.deviceId}`;
  await db.withTransactionAsync(async () => {
    const own = await db.getFirstAsync<{ id: string; remote: number }>(
      'SELECT id, remote FROM a1_sessions WHERE user_id = ? AND device_id = ? AND is_current = 1', [s.userId, s.deviceId],
    );
    await db.runAsync('UPDATE a1_sessions SET is_current = 0 WHERE user_id = ? AND device_id <> ?', [s.userId, s.deviceId]);
    if (own) {
      if (s.remoteSessionId && own.id !== s.remoteSessionId) {
        await db.runAsync('UPDATE a1_sessions SET id = ?, remote = 1 WHERE id = ?', [s.remoteSessionId, own.id]);
      } else {
        id = own.id;
      }
      await db.runAsync('UPDATE a1_sessions SET last_seen_at = ?, label = ? WHERE id = ?', [now, s.label, id]);
    } else {
      await db.runAsync(
        `INSERT INTO a1_sessions (id, user_id, device_id, label, platform, remote, created_at, last_seen_at, is_current)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [id, s.userId, s.deviceId, s.label, s.platform, s.remoteSessionId ? 1 : 0, now, now],
      );
      await logEvent(db, s.userId, 'session_start', s.deviceId, now);
    }
  });
  return id;
}

// Aligne l'état local sur la liste du serveur. Renvoie vrai si la session de cet appareil a été fermée à distance.
export async function applyRemoteSessions(
  db: SQLiteDatabase, userId: string, remote: RemoteSession[], deviceId: string, now: number = Date.now(),
): Promise<{ currentRevoked: boolean }> {
  let currentRevoked = false;
  await db.withTransactionAsync(async () => {
    const known = await db.getAllAsync<{ id: string; device_id: string; is_current: number; revoked_at: number | null }>(
      'SELECT id, device_id, is_current, revoked_at FROM a1_sessions WHERE user_id = ?', [userId],
    );
    const ids = new Set(remote.map((r) => r.id));
    for (const r of remote) {
      const isCurrent = r.current || r.deviceId === deviceId ? 1 : 0;
      await db.runAsync(
        `INSERT INTO a1_sessions (id, user_id, device_id, label, platform, remote, created_at, last_seen_at, is_current)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET label = excluded.label, last_seen_at = excluded.last_seen_at,
           is_current = excluded.is_current, revoked_at = NULL, remote = 1`,
        [r.id, userId, r.deviceId, r.label.slice(0, 80), r.platform, r.createdAt, r.lastSeenAt, isCurrent],
      );
    }
    for (const k of known) {
      if (ids.has(k.id) || k.revoked_at !== null) continue;
      const wasRemote = await db.getFirstAsync<{ remote: number }>('SELECT remote FROM a1_sessions WHERE id = ?', [k.id]);
      if (wasRemote?.remote !== 1) continue; // une session seulement locale n'est pas connue du serveur
      await db.runAsync('UPDATE a1_sessions SET revoked_at = ?, is_current = 0 WHERE id = ?', [now, k.id]);
      if (k.device_id === deviceId) {
        currentRevoked = true;
        await logEvent(db, userId, 'remote_logout', deviceId, now);
      }
    }
  });
  return { currentRevoked };
}

export async function markSessionRevoked(db: SQLiteDatabase, userId: string, sessionId: string, now: number = Date.now()): Promise<void> {
  await db.runAsync('UPDATE a1_sessions SET revoked_at = ?, is_current = 0 WHERE user_id = ? AND id = ? AND revoked_at IS NULL', [now, userId, sessionId]);
}

export async function markOthersRevoked(db: SQLiteDatabase, userId: string, keepId: string, now: number = Date.now()): Promise<void> {
  await db.runAsync('UPDATE a1_sessions SET revoked_at = ? WHERE user_id = ? AND id <> ? AND revoked_at IS NULL', [now, userId, keepId]);
}

export async function loadAccess(db: SQLiteDatabase, userId: string, now: number = Date.now(), limit?: number): Promise<{ signals: Signal[]; level: 'none' | 'watch' | 'review' }> {
  const signals = analyzeAccess(await listSessions(db, userId), await recentEvents(db, userId), now, limit);
  return { signals, level: overallLevel(signals) };
}

// ---------- Profils rapides (appareil partagé) ----------
export type LocalProfile = {
  id: string; displayName: string; avatar: string; isGuest: boolean; hasPin: boolean; lockedUntil: number; current: boolean;
};

export async function listLocalProfiles(db: SQLiteDatabase): Promise<LocalProfile[]> {
  const cur = await getSetting(db, 'current_user_id');
  const rows = await db.getAllAsync<{ id: string; display_name: string; avatar: string | null; is_guest: number | null; pin: string | null; locked_until: number | null }>(
    `SELECT u.id, u.display_name, u.avatar, e.is_guest, p.user_id AS pin, p.locked_until
     FROM users u LEFT JOIN a1_profile_extra e ON e.user_id = u.id LEFT JOIN a1_pin p ON p.user_id = u.id
     ORDER BY u.created_at, u.rowid`,
  );
  return rows.map((r) => ({
    id: r.id, displayName: r.display_name, avatar: r.avatar ?? 'initials', isGuest: r.is_guest === 1,
    hasPin: r.pin !== null, lockedUntil: r.locked_until ?? 0, current: r.id === cur,
  }));
}

export async function createQuickProfile(
  db: SQLiteDatabase, input: { displayName: string; avatar: string; lang: string; countryId: string | null },
): Promise<string> {
  const name = input.displayName.replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!name) throw new Error('name_required');
  const now = Date.now();
  const id = newId('u');
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO users (id, display_name, country_id, lang, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, name, input.countryId, input.lang, input.avatar, now, now],
    );
    await db.runAsync('INSERT INTO a1_profile_extra (user_id, is_guest, updated_at) VALUES (?, 1, ?)', [id, now]);
  });
  return id;
}

// Change le profil actif. Le code PIN du profil doit avoir été vérifié AVANT par l'appelant.
export async function switchProfile(db: SQLiteDatabase, userId: string): Promise<{ hasGoal: boolean }> {
  const u = await db.getFirstAsync<{ country_id: string | null }>('SELECT country_id FROM users WHERE id = ?', [userId]);
  if (!u) throw new Error('unknown_profile');
  const goal = await db.getFirstAsync<{ exam_id: string }>(
    "SELECT exam_id FROM user_goals WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1", [userId],
  );
  await db.withTransactionAsync(async () => {
    await setSetting(db, 'current_user_id', userId);
    if (u.country_id) await setSetting(db, 'selected_country', u.country_id);
    if (goal) await setSetting(db, 'selected_exam', goal.exam_id);
  });
  return { hasGoal: goal !== null };
}

// ---------- Packs de langues ----------
export type InstalledPack = LanguagePackManifest & { installedAt: number };

export async function listInstalledPacks(db: SQLiteDatabase): Promise<InstalledPack[]> {
  const rows = await db.getAllAsync<{ code: string; name: string; native_name: string; rtl: number; version: number; base_lang: string; coverage: number; reviewed: number; installed_at: number }>(
    'SELECT code, name, native_name, rtl, version, base_lang, coverage, reviewed, installed_at FROM a1_language_packs ORDER BY name',
  );
  const out: InstalledPack[] = [];
  for (const r of rows) {
    const m = validateManifest({ code: r.code, name: r.name, nativeName: r.native_name, rtl: r.rtl === 1, version: r.version, baseLang: r.base_lang, coverage: r.coverage, reviewed: r.reviewed === 1 });
    if (m) out.push({ ...m, installedAt: r.installed_at });
  }
  return out;
}

// `base` = textes de l'application dans la langue de repli, pour mesurer la couverture réelle
export async function installPack(db: SQLiteDatabase, manifest: LanguagePackManifest, strings: PackStrings, base: unknown, now: number = Date.now()): Promise<number> {
  const coverage = measureCoverage(base, strings);
  await db.runAsync(
    `INSERT INTO a1_language_packs (code, name, native_name, rtl, version, base_lang, coverage, reviewed, strings, installed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET name = excluded.name, native_name = excluded.native_name, rtl = excluded.rtl,
       version = excluded.version, base_lang = excluded.base_lang, coverage = excluded.coverage,
       reviewed = excluded.reviewed, strings = excluded.strings, installed_at = excluded.installed_at`,
    [manifest.code, manifest.name, manifest.nativeName, manifest.rtl ? 1 : 0, manifest.version, manifest.baseLang, coverage, manifest.reviewed ? 1 : 0, JSON.stringify(strings), now],
  );
  return coverage;
}

export async function loadPackStrings(db: SQLiteDatabase, code: string): Promise<PackStrings> {
  const r = await db.getFirstAsync<{ strings: string }>('SELECT strings FROM a1_language_packs WHERE code = ?', [code]);
  return parsePackStrings(r?.strings ?? null);
}

export async function removePack(db: SQLiteDatabase, code: string): Promise<void> {
  await db.runAsync('DELETE FROM a1_language_packs WHERE code = ?', [code]);
  if ((await getSetting(db, 'a1_active_langpack')) === code) await setSetting(db, 'a1_active_langpack', '');
}
