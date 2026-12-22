// Adaptateur expo-crypto pour le PIN (non testable avec Node : les tests utilisent node:crypto).
import * as Crypto from 'expo-crypto';
import type { Sha256 } from './pin';

export const sha256Hex: Sha256 = (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);

// Sel aléatoire de 16 octets (hexadécimal)
export async function randomSalt(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
