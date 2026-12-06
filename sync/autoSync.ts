import { AppState } from 'react-native';
import { watchNetwork } from './network';

// Lance la synchronisation :
//  - quand le réseau revient,
//  - quand l'application repasse au premier plan,
//  - toutes les 5 minutes tant qu'elle est ouverte.
// runSync ignore les appels en double, donc aucun risque de collision.
export function startAutoSync(
  run: () => Promise<unknown>,
  intervalMs: number = 5 * 60 * 1000,
): () => void {
  let stopped = false;
  let wasOnline = false;

  const trigger = () => {
    if (!stopped) run().catch(() => undefined);
  };

  const unwatch = watchNetwork((info) => {
    if (info.online && !wasOnline) trigger();
    wasOnline = info.online;
  });

  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') trigger();
  });

  const timer = setInterval(trigger, intervalMs);

  return () => {
    stopped = true;
    unwatch();
    subscription.remove();
    clearInterval(timer);
  };
}
