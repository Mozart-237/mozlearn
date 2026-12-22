import { useEffect, useState } from 'react';
import { getNetworkSample, watchNetworkSample } from '../offline/network';

/** État réseau simple pour les écrans de paiement (par défaut : hors ligne tant que non connu). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(false);
  useEffect(() => {
    let alive = true;
    getNetworkSample().then((n) => { if (alive) setOnline(n.online); }).catch(() => undefined);
    const off = watchNetworkSample((n) => setOnline(n.online));
    return () => { alive = false; off(); };
  }, []);
  return online;
}
