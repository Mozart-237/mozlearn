import * as Crypto from 'expo-crypto';
import type { Hasher } from './types';

/** SHA-256 (hex) via expo-crypto. */
export const expoHasher: Hasher = async (bytes) => {
  const buf = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
};
