// Minuteur de prise de parole : préparation puis exposé. Pur.
export type OralPhase = 'prep' | 'speak' | 'over';
export function oralPhase(prepSec: number, speakSec: number, elapsed: number): { phase: OralPhase; remaining: number } {
  if (elapsed < prepSec) return { phase: 'prep', remaining: prepSec - elapsed };
  if (elapsed < prepSec + speakSec) return { phase: 'speak', remaining: prepSec + speakSec - elapsed };
  return { phase: 'over', remaining: 0 };
}
