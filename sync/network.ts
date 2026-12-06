import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

export type NetworkInfo = {
  online: boolean;
  type: string;
  expensive: boolean; // vrai en données mobiles : on peut éviter les gros transferts
};

function toInfo(state: NetInfoState): NetworkInfo {
  const details = state.details as { isConnectionExpensive?: boolean } | null;
  return {
    online: state.isConnected === true && state.isInternetReachable !== false,
    type: state.type,
    expensive: details?.isConnectionExpensive === true,
  };
}

export async function getNetwork(): Promise<NetworkInfo> {
  return toInfo(await NetInfo.fetch());
}

export function watchNetwork(callback: (info: NetworkInfo) => void): () => void {
  return NetInfo.addEventListener((state) => callback(toInfo(state)));
}
