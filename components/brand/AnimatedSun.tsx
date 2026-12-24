import React, { useEffect, useState } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { SunMark } from './Sun';

type Props = { size?: number; target: number; rays?: number; half?: boolean; color?: string; stepMs?: number; delayMs?: number };

/**
 * Soleil dont les rayons s'allument un à un jusqu'à `target` (une seule fois, ~900 ms au total).
 * Sans animations (réglage ou accessibilité) : rayons allumés immédiatement.
 */
export function AnimatedSun({ size = 140, target, rays = 7, half = false, color, stepMs, delayMs = 150 }: Props) {
  const { animations } = useTheme();
  const [lit, setLit] = useState(animations ? 0 : target);
  useEffect(() => {
    if (!animations) {
      setLit(target);
      return;
    }
    setLit(0);
    const step = stepMs ?? Math.max(40, Math.min(130, Math.round(900 / Math.max(1, target))));
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= target; i++) timers.push(setTimeout(() => setLit(i), delayMs + i * step));
    return () => timers.forEach(clearTimeout);
  }, [animations, target, stepMs, delayMs]);
  return <SunMark size={size} lit={lit} rays={rays} half={half} color={color} />;
}
