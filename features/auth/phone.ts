// Fonctions pures (sans dépendance) : testables avec `node tests/run.mjs`

// Renvoie un numéro au format international +XXXXXXXX, ou null s'il est invalide.
// countryCode : indicatif du pays choisi, avec ou sans "+" (ex. "237" ou "+237").
export function normalizePhone(input: string, countryCode: string): string | null {
  const raw = input.trim();
  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  const cc = countryCode.replace(/\D/g, '');

  if (raw.startsWith('+')) {
    // déjà international
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else {
    // numéro national : on retire le 0 de tête puis on ajoute l'indicatif du pays.
    // Si la personne a déjà tapé l'indicatif (ex. 237677...), on ne le double pas.
    digits = digits.replace(/^0+/, '');
    if (!cc) return null;
    const alreadyHasCode = digits.startsWith(cc) && digits.length >= cc.length + 8;
    if (!alreadyHasCode) digits = cc + digits;
  }

  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}

// +237677123456 -> +237••••456
export function maskPhone(phone: string): string {
  if (phone.length <= 7) return phone;
  return `${phone.slice(0, 4)}••••${phone.slice(-3)}`;
}

export const OTP_LENGTH = 6;

export function isValidOtp(code: string, length: number = OTP_LENGTH): boolean {
  return new RegExp(`^\\d{${length}}$`).test(code);
}

// Secondes à attendre avant de pouvoir redemander un code
export function cooldownLeft(
  lastSentAt: number | null,
  now: number,
  cooldownSec: number = 60,
): number {
  if (lastSentAt === null) return 0;
  const left = cooldownSec - Math.floor((now - lastSentAt) / 1000);
  return Math.max(0, Math.min(cooldownSec, left));
}
