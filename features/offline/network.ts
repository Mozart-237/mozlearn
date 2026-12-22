import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import type { NetSample } from './mode';

function toSample(s: NetInfoState): NetSample {
  const d = s.details as { isConnectionExpensive?: boolean; cellularGeneration?: string | null } | null;
  return {
    online: s.isConnected === true && s.isInternetReachable !== false,
    type: s.type,
    cellularGeneration: d?.cellularGeneration ?? null,
    expensive: d?.isConnectionExpensive === true,
  };
}

export async function getNetworkSample(): Promise<NetSample> {
  return toSample(await NetInfo.fetch());
}

export function watchNetworkSample(cb: (n: NetSample) => void): () => void {
  return NetInfo.addEventListener((s) => cb(toSample(s)));
}
