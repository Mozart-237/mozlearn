import { useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';

/** Vibration de réussite (double, courte) une fois, si les animations sont actives. */
export function useSuccessHaptic(active: boolean) {
  const { animations } = useTheme();
  useEffect(() => {
    if (active && animations) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, [active, animations]);
}
