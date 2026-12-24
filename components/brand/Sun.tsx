import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeContext';

type SunProps = {
  size?: number;
  /** nombre de rayons allumés (0..rays) */
  lit?: number;
  rays?: number;
  /** demi-soleil posé sur l'horizon (tableau de bord) */
  half?: boolean;
  color?: string;
};

/**
 * Soleil du logo MOZLEARN : disque et rayons. Les rayons s'allument avec la progression.
 * Aucune image : tout est dessiné en vecteur (léger).
 */
export function SunMark({ size = 120, lit = 0, rays = 7, half = false, color }: SunProps) {
  const { colors } = useTheme();
  const sun = color ?? colors.brand;
  const cx = size / 2;
  const cy = half ? size * 0.5 : size / 2;
  const r = size * (half ? 0.26 : 0.22);
  const inner = r + size * 0.06;
  const outer = r + size * (half ? 0.2 : 0.17);
  const start = half ? Math.PI : 0;
  const span = half ? Math.PI : Math.PI * 2;
  const count = Math.max(1, rays);
  const lines = Array.from({ length: count }, (_, i) => {
    const a = half ? start + (span * (i + 0.5)) / count : start + (span * i) / count - Math.PI / 2;
    const on = i < lit;
    return (
      <Line
        key={i}
        x1={cx + Math.cos(a) * inner}
        y1={cy + Math.sin(a) * inner}
        x2={cx + Math.cos(a) * outer}
        y2={cy + Math.sin(a) * outer}
        stroke={on ? sun : colors.border}
        strokeWidth={size * 0.035}
        strokeLinecap="round"
      />
    );
  });
  const h = half ? size * 0.56 : size;
  return (
    <View style={{ width: size, height: h }} accessible accessibilityRole="image" accessibilityLabel={`${Math.min(lit, count)}/${count}`}>
      <Svg width={size} height={h} viewBox={`0 0 ${size} ${h}`}>
        {lines}
        {half ? (
          <Path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy} Z`} fill={sun} />
        ) : (
          <Circle cx={cx} cy={cy} r={r} fill={sun} />
        )}
        {half ? <Line x1={size * 0.08} y1={cy} x2={size * 0.92} y2={cy} stroke={colors.border} strokeWidth={2} strokeLinecap="round" /> : null}
      </Svg>
    </View>
  );
}

/** Trois pages du logo (bleu, vert, orange) en arcs : sert d'en-tête et de transition. */
export function PagesArc({ width = 320, height = 70 }: { width?: number; height?: number }) {
  const { colors } = useTheme();
  const w = width;
  const mk = (y: number, c: string, o: number) => (
    <Path key={c} d={`M 0 ${y} Q ${w / 2} ${y - 48} ${w} ${y}`} stroke={c} strokeWidth={6} strokeLinecap="round" fill="none" opacity={o} />
  );
  return (
    <Svg width={w} height={height} viewBox={`0 0 ${w} ${height}`}>
      {mk(height - 8, colors.primary, 1)}
      {mk(height - 22, colors.green, 0.9)}
      {mk(height - 36, colors.brand, 0.9)}
    </Svg>
  );
}
