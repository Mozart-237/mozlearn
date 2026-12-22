// Logique pure du lot a1 : e-mail, mineurs, parrainage, pseudo. Aucun import.

// ---------- E-mail ----------
export const EMAIL_CODE_LENGTH = 6;

export function normalizeEmail(input: string): string | null {
  const e = input.trim().toLowerCase();
  if (e.length > 254) return null;
  return /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/.test(e) ? e : null;
}

// ada@example.com -> a••@example.com
export function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at < 1) return email;
  return `${email.slice(0, 1)}••${email.slice(at)}`;
}

export function isValidEmailCode(code: string): boolean {
  return new RegExp(`^\\d{${EMAIL_CODE_LENGTH}}$`).test(code.trim());
}

// ---------- Mineurs ----------
// Âge de majorité : il varie selon les pays. Par défaut on prend la valeur la plus protectrice (18).
export const DEFAULT_MAJORITY_AGE = 18;
export const MIN_BIRTH_AGE = 5;

export function isValidBirthYear(year: number, nowYear: number): boolean {
  return Number.isInteger(year) && year <= nowYear - MIN_BIRTH_AGE && year >= nowYear - 100;
}

// On ne connaît que l'année de naissance : dans le doute (anniversaire pas encore passé), on protège.
export function isMinor(birthYear: number | null, nowYear: number, majorityAge: number = DEFAULT_MAJORITY_AGE): boolean {
  if (birthYear === null) return false;
  return nowYear - birthYear - 1 < majorityAge;
}

export type GuardianStatus = 'none' | 'pending' | 'verified' | 'declined';

export type MinorPolicy = {
  publicProfile: boolean;
  aiAssistant: boolean;
  marketing: boolean;
  needsGuardian: boolean;
};

// Par défaut le plus protecteur : un mineur n'a ni profil public ni marketing ; l'IA exige l'accord du parent.
export function minorPolicy(minor: boolean, guardian: GuardianStatus): MinorPolicy {
  if (!minor) return { publicProfile: true, aiAssistant: true, marketing: true, needsGuardian: false };
  return {
    publicProfile: false,
    aiAssistant: guardian === 'verified',
    marketing: false,
    needsGuardian: guardian !== 'verified',
  };
}

export function normalizeGuardianContact(
  input: string,
  kind: 'email' | 'phone',
  phoneCode: string,
  normalizePhone: (raw: string, code: string) => string | null,
): string | null {
  return kind === 'email' ? normalizeEmail(input) : normalizePhone(input, phoneCode);
}

// ---------- Parrainage ----------
// Alphabet sans caractères ambigus (pas de 0/O, 1/I/L). Le dernier caractère est une clé de contrôle
// qui détecte la plupart des fautes de frappe, sans serveur.
export const REFERRAL_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const REFERRAL_PREFIX = 'ML-';
const BODY = 5;

function checkChar(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += (REFERRAL_ALPHABET.indexOf(body[i]) + 1) * (i + 1);
  return REFERRAL_ALPHABET[sum % REFERRAL_ALPHABET.length];
}

export function generateReferralCode(rand: () => number): string {
  let body = '';
  for (let i = 0; i < BODY; i++) body += REFERRAL_ALPHABET[Math.floor(rand() * REFERRAL_ALPHABET.length) % REFERRAL_ALPHABET.length];
  return `${REFERRAL_PREFIX}${body}${checkChar(body)}`;
}

export function normalizeReferralCode(input: string): string | null {
  let c = input.toUpperCase().replace(/[\s-]/g, '');
  if (c.startsWith('ML')) c = c.slice(2);
  if (c.length !== BODY + 1) return null;
  for (const ch of c) if (!REFERRAL_ALPHABET.includes(ch)) return null;
  if (checkChar(c.slice(0, BODY)) !== c[BODY]) return null;
  return `${REFERRAL_PREFIX}${c}`;
}

export type ReferralCheck = { ok: true; code: string } | { ok: false; reason: 'format' | 'own' };

export function checkReferralInput(input: string, myCode: string | null): ReferralCheck {
  const code = normalizeReferralCode(input);
  if (!code) return { ok: false, reason: 'format' };
  if (myCode && code === myCode) return { ok: false, reason: 'own' };
  return { ok: true, code };
}

// ---------- Pseudo ----------
export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;

export type NicknameCheck = { ok: true; value: string } | { ok: false; reason: 'length' | 'chars' | 'personal' };

// On refuse les pseudos qui ressemblent à un numéro ou à un e-mail : protection de la vie privée, surtout des mineurs.
export function checkNickname(input: string): NicknameCheck {
  const v = input.trim().replace(/\s+/g, ' ');
  if (v.length < NICKNAME_MIN || v.length > NICKNAME_MAX) return { ok: false, reason: 'length' };
  if (!/^[\p{L}\p{N}_. -]+$/u.test(v)) return { ok: false, reason: 'chars' };
  if (/\d{7,}/.test(v.replace(/[ .-]/g, '')) || v.includes('@')) return { ok: false, reason: 'personal' };
  return { ok: true, value: v };
}

// ---------- Établissements ----------
// Code remis par l'école ou le centre : lettres et chiffres, 4 à 12 caractères.
export function normalizeInstitutionCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[\s-]/g, '');
  return /^[A-Z0-9]{4,12}$/.test(c) ? c : null;
}
