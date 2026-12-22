import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../../db/settings';
import { newId } from '../../db/helpers';
import { enqueueChange } from '../../sync/queue';
import { checkReferralInput, generateReferralCode, type GuardianStatus } from './account';
import { normalizeAvatar } from './avatars';
import {
  parseAvailability,
  parseConstraints,
  type Availability,
  type Constraints,
  type Target,
} from './studyPrefs';

type Rec = Record<string, unknown>;

export const currentUserId = (db: SQLiteDatabase) => getSetting(db, 'current_user_id');

// ---------- Profil étendu ----------
export type Extra = {
  userId: string;
  nickname: string;
  birthYear: number | null;
  isGuest: boolean;
  target: Target | null;
  constraints: Constraints;
  availability: Availability;
  avatar: string;
};

type ExtraRow = {
  nickname: string | null;
  birth_year: number | null;
  is_guest: number | null;
  target_kind: string | null;
  target_value: number | null;
  target_scale: number | null;
  constraints: string | null;
  availability: string | null;
  avatar: string | null;
};

export async function loadExtra(db: SQLiteDatabase, userId: string): Promise<Extra> {
  const r = await db.getFirstAsync<ExtraRow>(
    `SELECT e.nickname, e.birth_year, e.is_guest, e.target_kind, e.target_value, e.target_scale,
            e.constraints, e.availability, u.avatar
     FROM users u LEFT JOIN a1_profile_extra e ON e.user_id = u.id WHERE u.id = ?`,
    [userId],
  );
  const kind = r?.target_kind === 'score' || r?.target_kind === 'rank' ? r.target_kind : null;
  return {
    userId,
    nickname: r?.nickname ?? '',
    birthYear: r?.birth_year ?? null,
    isGuest: r?.is_guest === 1,
    target: kind && r?.target_value != null ? { kind, value: r.target_value, scale: r.target_scale ?? null } : null,
    constraints: parseConstraints(r?.constraints ?? null),
    availability: parseAvailability(r?.availability ?? null),
    avatar: normalizeAvatar(r?.avatar ?? null),
  };
}

const EXTRA_COLUMNS = ['nickname', 'birth_year', 'is_guest', 'target_kind', 'target_value', 'target_scale', 'constraints', 'availability'];

async function patchExtra(db: SQLiteDatabase, userId: string, cols: Rec, now: number = Date.now()): Promise<void> {
  const keys = Object.keys(cols);
  if (keys.some((k) => !EXTRA_COLUMNS.includes(k))) throw new Error('bad_column');
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT OR IGNORE INTO a1_profile_extra (user_id, updated_at) VALUES (?, ?)', [userId, now]);
    if (keys.length) {
      await db.runAsync(
        `UPDATE a1_profile_extra SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE user_id = ?`,
        [...keys.map((k) => cols[k] as never), now, userId],
      );
    }
    const record = await db.getFirstAsync<Rec>('SELECT * FROM a1_profile_extra WHERE user_id = ?', [userId]);
    if (record && record.is_guest !== 1) await enqueueChange(db, 'a1_profile_extra', userId, 'upsert', record as never, now);
  });
}

export const saveNickname = (db: SQLiteDatabase, userId: string, value: string | null) => patchExtra(db, userId, { nickname: value });
export const saveBirthYear = (db: SQLiteDatabase, userId: string, year: number | null) => patchExtra(db, userId, { birth_year: year });
export const saveConstraints = (db: SQLiteDatabase, userId: string, c: Constraints) => patchExtra(db, userId, { constraints: JSON.stringify(c) });
export const saveAvailability = (db: SQLiteDatabase, userId: string, a: Availability) => patchExtra(db, userId, { availability: JSON.stringify(a) });
export const saveTarget = (db: SQLiteDatabase, userId: string, t: Target | null) =>
  patchExtra(db, userId, { target_kind: t?.kind ?? null, target_value: t?.value ?? null, target_scale: t?.scale ?? null });

export async function saveAvatar(db: SQLiteDatabase, userId: string, avatarId: string): Promise<void> {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE users SET avatar = ?, updated_at = ? WHERE id = ?', [normalizeAvatar(avatarId), now, userId]);
    const record = await db.getFirstAsync<Rec>('SELECT * FROM users WHERE id = ?', [userId]);
    if (record) await enqueueChange(db, 'users', userId, 'upsert', record as never, now);
  });
}

// ---------- Mode invité et connexion ----------
export type GuestInput = { displayName: string; lang: string; countryId: string | null };

// Crée un profil local sans compte. Si un profil existe déjà, il est conservé tel quel.
export async function startGuest(db: SQLiteDatabase, input: GuestInput): Promise<{ userId: string; created: boolean }> {
  const existing = await currentUserId(db);
  if (existing) return { userId: existing, created: false };
  const now = Date.now();
  const userId = newId('u');
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO users (id, display_name, country_id, lang, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, input.displayName, input.countryId, input.lang, now, now],
    );
    await db.runAsync('INSERT INTO a1_profile_extra (user_id, is_guest, updated_at) VALUES (?, 1, ?)', [userId, now]);
    await setSetting(db, 'current_user_id', userId);
  });
  return { userId, created: true };
}

export type SignInInput = {
  provider: 'email' | 'google' | 'facebook';
  identifier: string;
  remoteId: string;
  isNewAccount: boolean;
  simulated: boolean;
  displayName?: string;
  fallbackName: string;
  lang: string;
  countryId: string | null;
};

export type SignInOutcome = { userId: string; convertedFromGuest: boolean; existingServerAccount: boolean };

// Relie une identité au profil courant. Le profil garde le MÊME identifiant : un invité qui crée son compte
// conserve toute sa progression (aucune copie, aucune migration de données).
export async function completeSignIn(db: SQLiteDatabase, input: SignInInput): Promise<SignInOutcome> {
  const now = Date.now();
  let userId = await currentUserId(db);
  let converted = false;
  await db.withTransactionAsync(async () => {
    if (!userId) {
      userId = newId('u');
      await db.runAsync(
        'INSERT INTO users (id, display_name, country_id, lang, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, input.displayName?.trim() || input.fallbackName, input.countryId, input.lang, now, now],
      );
      await setSetting(db, 'current_user_id', userId);
    }
    const id = userId as string;
    const extra = await db.getFirstAsync<{ is_guest: number }>('SELECT is_guest FROM a1_profile_extra WHERE user_id = ?', [id]);
    converted = extra?.is_guest === 1;
    await db.runAsync('INSERT OR IGNORE INTO a1_profile_extra (user_id, updated_at) VALUES (?, ?)', [id, now]);
    await db.runAsync('UPDATE a1_profile_extra SET is_guest = 0, updated_at = ? WHERE user_id = ?', [now, id]);
    if (input.provider === 'email') await db.runAsync('UPDATE users SET email = ?, updated_at = ? WHERE id = ?', [input.identifier, now, id]);
    // En simulation, aucun identifiant serveur n'est enregistré : il serait faux.
    if (!input.simulated) {
      await db.runAsync('UPDATE users SET remote_id = ?, updated_at = ? WHERE id = ?', [input.remoteId, now, id]);
      await setSetting(db, 'remote_id', input.remoteId);
    }
    await db.runAsync(
      `INSERT INTO a1_identities (id, user_id, provider, identifier, simulated, verified_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, provider) DO UPDATE SET identifier = excluded.identifier,
         simulated = excluded.simulated, verified_at = excluded.verified_at`,
      [newId('idn'), id, input.provider, input.identifier, input.simulated ? 1 : 0, now, now],
    );
    const user = await db.getFirstAsync<Rec>('SELECT * FROM users WHERE id = ?', [id]);
    if (user && !input.simulated) await enqueueChange(db, 'users', id, 'upsert', user as never, now);
    const record = await db.getFirstAsync<Rec>('SELECT * FROM a1_profile_extra WHERE user_id = ?', [id]);
    if (record && !input.simulated) await enqueueChange(db, 'a1_profile_extra', id, 'upsert', record as never, now);
  });
  return { userId: userId as string, convertedFromGuest: converted, existingServerAccount: !input.isNewAccount };
}

export type LinkedIdentity = { id: string; provider: 'email' | 'google' | 'facebook'; identifier: string; simulated: boolean; verifiedAt: number | null };

export async function listIdentities(db: SQLiteDatabase, userId: string): Promise<LinkedIdentity[]> {
  const rows = await db.getAllAsync<{ id: string; provider: LinkedIdentity['provider']; identifier: string; simulated: number; verified_at: number | null }>(
    'SELECT id, provider, identifier, simulated, verified_at FROM a1_identities WHERE user_id = ? ORDER BY created_at',
    [userId],
  );
  return rows.map((r) => ({ id: r.id, provider: r.provider, identifier: r.identifier, simulated: r.simulated === 1, verifiedAt: r.verified_at }));
}

// ---------- Consentement parental ----------
export type GuardianRecord = {
  status: Exclude<GuardianStatus, 'none'>;
  contact: string;
  kind: 'email' | 'phone';
  name: string;
  requestId: string | null;
  simulated: boolean;
  requestedAt: number;
  verifiedAt: number | null;
};

export async function loadGuardian(db: SQLiteDatabase, userId: string): Promise<GuardianRecord | null> {
  const r = await db.getFirstAsync<{
    status: GuardianRecord['status']; contact: string; contact_kind: 'email' | 'phone'; guardian_name: string | null;
    request_id: string | null; simulated: number; requested_at: number; verified_at: number | null;
  }>('SELECT * FROM a1_guardian_consents WHERE user_id = ?', [userId]);
  if (!r) return null;
  return {
    status: r.status, contact: r.contact, kind: r.contact_kind, name: r.guardian_name ?? '',
    requestId: r.request_id, simulated: r.simulated === 1, requestedAt: r.requested_at, verifiedAt: r.verified_at,
  };
}

export async function guardianStatusOf(db: SQLiteDatabase, userId: string): Promise<GuardianStatus> {
  return (await loadGuardian(db, userId))?.status ?? 'none';
}

export async function saveGuardianRequest(
  db: SQLiteDatabase,
  userId: string,
  r: { contact: string; kind: 'email' | 'phone'; name: string; requestId: string; simulated: boolean },
  now: number = Date.now(),
): Promise<void> {
  await db.runAsync(
    `INSERT INTO a1_guardian_consents (user_id, guardian_name, contact, contact_kind, status, request_id, simulated, requested_at)
     VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET guardian_name = excluded.guardian_name, contact = excluded.contact,
       contact_kind = excluded.contact_kind, status = 'pending', request_id = excluded.request_id,
       simulated = excluded.simulated, requested_at = excluded.requested_at, verified_at = NULL`,
    [userId, r.name.trim().slice(0, 80), r.contact, r.kind, r.requestId, r.simulated ? 1 : 0, now],
  );
}

export async function setGuardianStatus(db: SQLiteDatabase, userId: string, status: 'verified' | 'declined', now: number = Date.now()): Promise<void> {
  await db.runAsync(
    'UPDATE a1_guardian_consents SET status = ?, verified_at = ? WHERE user_id = ?',
    [status, status === 'verified' ? now : null, userId],
  );
}

// ---------- Parrainage ----------
export type Referral = { myCode: string; redeemedCode: string | null; status: 'pending' | 'confirmed' | 'rejected' | null; redeemedAt: number | null };

export async function ensureReferral(db: SQLiteDatabase, userId: string, rand: () => number = Math.random): Promise<Referral> {
  const found = await loadReferral(db, userId);
  if (found) return found;
  const now = Date.now();
  for (let i = 0; i < 8; i++) {
    const code = generateReferralCode(rand);
    const res = await db.runAsync('INSERT OR IGNORE INTO a1_referral (user_id, my_code, created_at) VALUES (?, ?, ?)', [userId, code, now]);
    if (res.changes > 0) break;
  }
  const created = await loadReferral(db, userId);
  if (!created) throw new Error('referral_failed');
  return created;
}

export async function loadReferral(db: SQLiteDatabase, userId: string): Promise<Referral | null> {
  const r = await db.getFirstAsync<{ my_code: string; redeemed_code: string | null; redeemed_status: Referral['status']; redeemed_at: number | null }>(
    'SELECT my_code, redeemed_code, redeemed_status, redeemed_at FROM a1_referral WHERE user_id = ?',
    [userId],
  );
  return r ? { myCode: r.my_code, redeemedCode: r.redeemed_code, status: r.redeemed_status, redeemedAt: r.redeemed_at } : null;
}

export type RedeemOutcome = { ok: true; code: string } | { ok: false; reason: 'format' | 'own' | 'already' };

// Enregistre le code saisi (« en attente » : seul le serveur peut le confirmer)
export async function redeemReferralLocal(db: SQLiteDatabase, userId: string, input: string, now: number = Date.now()): Promise<RedeemOutcome> {
  const ref = await ensureReferral(db, userId);
  if (ref.redeemedCode) return { ok: false, reason: 'already' };
  const check = checkReferralInput(input, ref.myCode);
  if (!check.ok) return check;
  await db.runAsync(
    "UPDATE a1_referral SET redeemed_code = ?, redeemed_status = 'pending', redeemed_at = ? WHERE user_id = ?",
    [check.code, now, userId],
  );
  return { ok: true, code: check.code };
}

export async function setReferralStatus(db: SQLiteDatabase, userId: string, status: 'confirmed' | 'rejected'): Promise<void> {
  await db.runAsync('UPDATE a1_referral SET redeemed_status = ? WHERE user_id = ? AND redeemed_code IS NOT NULL', [status, userId]);
}

// ---------- Établissements ----------
export type Membership = { id: string; code: string; name: string; role: 'student' | 'teacher'; simulated: boolean; joinedAt: number };

export async function listMemberships(db: SQLiteDatabase, userId: string): Promise<Membership[]> {
  const rows = await db.getAllAsync<{ id: string; code: string; name: string; role: Membership['role']; simulated: number; joined_at: number }>(
    'SELECT id, code, name, role, simulated, joined_at FROM a1_institutions WHERE user_id = ? ORDER BY joined_at',
    [userId],
  );
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, role: r.role, simulated: r.simulated === 1, joinedAt: r.joined_at }));
}

export async function addMembership(
  db: SQLiteDatabase, userId: string, m: { code: string; name: string; role: 'student' | 'teacher'; simulated: boolean },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO a1_institutions (id, user_id, code, name, role, simulated, joined_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, code) DO UPDATE SET name = excluded.name, role = excluded.role`,
    [newId('ins'), userId, m.code, m.name.slice(0, 120), m.role, m.simulated ? 1 : 0, Date.now()],
  );
}

export async function removeMembership(db: SQLiteDatabase, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM a1_institutions WHERE user_id = ? AND id = ?', [userId, id]);
}
