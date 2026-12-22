// Code PIN : règles, hachage (via une fonction SHA-256 injectée) et verrouillage. Logique pure.

export type Sha256 = (text: string) => Promise<string>;

export const PIN_MIN = 4;
export const PIN_MAX = 6;
export const PIN_ROUNDS = 200;

export function isValidPinFormat(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(pin);
}

// Refuse les codes évidents : 0000, 1234, 4321…
export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const d = pin.split('').map(Number);
  const step = d[1] - d[0];
  return Math.abs(step) === 1 && d.every((v, i) => i === 0 || v - d[i - 1] === step);
}

export async function hashPin(sha: Sha256, pin: string, salt: string, rounds: number = PIN_ROUNDS): Promise<string> {
  let h = await sha(`${salt}:${pin}`);
  for (let i = 1; i < rounds; i++) h = await sha(`${h}:${salt}`);
  return h;
}

// Comparaison sans arrêt anticipé
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type PinRecord = { hash: string; salt: string; rounds: number; failed: number; lockedUntil: number };

export const FREE_ATTEMPTS = 5;
// Durée de blocage selon le nombre d'échecs consécutifs (politique locale de l'application)
export function lockoutMs(failed: number): number {
  if (failed < FREE_ATTEMPTS) return 0;
  const steps = [30_000, 60_000, 300_000, 900_000, 3_600_000];
  return steps[Math.min(failed - FREE_ATTEMPTS, steps.length - 1)];
}

export function lockRemainingMs(lockedUntil: number, now: number): number {
  return Math.max(0, lockedUntil - now);
}

export function attemptsLeft(failed: number): number {
  return Math.max(0, FREE_ATTEMPTS - failed);
}

export type PinCheck =
  | { status: 'ok'; failed: 0; lockedUntil: 0 }
  | { status: 'wrong'; failed: number; lockedUntil: number }
  | { status: 'locked'; failed: number; lockedUntil: number; remainingMs: number };

export async function checkPin(sha: Sha256, pin: string, rec: PinRecord, now: number): Promise<PinCheck> {
  const remaining = lockRemainingMs(rec.lockedUntil, now);
  if (remaining > 0) return { status: 'locked', failed: rec.failed, lockedUntil: rec.lockedUntil, remainingMs: remaining };
  const ok = safeEqual(await hashPin(sha, pin, rec.salt, rec.rounds), rec.hash);
  if (ok) return { status: 'ok', failed: 0, lockedUntil: 0 };
  const failed = rec.failed + 1;
  const wait = lockoutMs(failed);
  return { status: 'wrong', failed, lockedUntil: wait ? now + wait : 0 };
}

// ---------- Biométrie : interface seulement ----------
// Aucun module biométrique n'est installé. L'application dépend de cette interface ; l'implémentation
// réelle (ex. expo-local-authentication) sera branchée plus tard.
export interface BiometricAuth {
  isAvailable(): Promise<boolean>;
  authenticate(reason: string): Promise<boolean>;
}

export const NoBiometric: BiometricAuth = {
  async isAvailable() { return false; },
  async authenticate() { return false; },
};
