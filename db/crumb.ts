// Journal de pas de démarrage : permet de savoir où l'application s'est arrêtée après un plantage.
// Fichier pur (aucun import natif) ; le stockage est branché par components/Crash.tsx.
let sink: ((step: string) => void) | null = null;
let last = '';

export function setCrumbSink(fn: ((step: string) => void) | null): void {
  sink = fn;
}

export function crumb(step: string): void {
  if (step === last) return;
  last = step;
  try {
    sink?.(step);
  } catch {
    // ne jamais gêner l'application
  }
}
