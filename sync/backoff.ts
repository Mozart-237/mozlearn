export const MAX_ATTEMPTS = 12;

// Délai entre deux tentatives : 5 s, 10 s, 20 s ... jusqu'à 30 min, avec un peu
// d'aléatoire pour que des milliers de téléphones ne frappent pas le serveur ensemble.
export function backoffMs(attempts: number, random: () => number = Math.random): number {
  const base = 5000 * 2 ** Math.min(Math.max(attempts, 0), 8);
  const capped = Math.min(base, 30 * 60 * 1000);
  const jitter = 0.5 + random() * 0.5;
  return Math.round(capped * jitter);
}
