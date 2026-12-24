import React, { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeContext';

type Star = { id: string; name: string; value: number };

/** Constellation de progression (E45) : une étoile par matière, plus elle est maîtrisée, plus elle brille. */
export function Constellation({ stars, width = 320, height = 160, onSelect }: { stars: Star[]; width?: number; height?: number; onSelect?: (id: string) => void }) {
  const { colors } = useTheme();
  const [scale, setScale] = useState(1);
  const start = useRef<{ d: number; s: number } | null>(null);
  const dist = (t: any[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
  const touch = {
    onTouchStart: (e: any) => { const t = e.nativeEvent.touches; if (t.length === 2) start.current = { d: dist(t), s: scale }; },
    onTouchMove: (e: any) => {
      const t = e.nativeEvent.touches;
      if (t.length === 2 && start.current) setScale(Math.max(1, Math.min(2.5, (start.current.s * dist(t)) / Math.max(1, start.current.d))));
    },
    onTouchEnd: () => { start.current = null; },
  };
  const n = stars.length;
  if (n === 0) return null;
  const pts = stars.map((s, i) => ({
    ...s,
    x: n === 1 ? width / 2 : 24 + (i * (width - 48)) / (n - 1),
    y: height / 2 + (i % 2 === 0 ? -1 : 1) * (height * 0.22) * (0.4 + ((i * 37) % 10) / 14),
  }));
  const v = (x: number) => Math.max(0, Math.min(1, x));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={stars.map((s) => `${s.name} ${Math.round(v(s.value) * 100)}%`).join(', ')} style={{ width, height, overflow: 'hidden' }} {...touch}>
      <View style={{ width, height, transform: [{ scale }] }}>
      <Svg width={width} height={height}>
        {pts.slice(1).map((p, i) => (
          <Line key={`l${i}`} x1={pts[i].x} y1={pts[i].y} x2={p.x} y2={p.y} stroke={colors.border} strokeWidth={1.5} />
        ))}
        {pts.map((p) => (
          <React.Fragment key={p.id}>
            <Circle cx={p.x} cy={p.y} r={6 + v(p.value) * 12} fill={colors.brand} opacity={0.12 + v(p.value) * 0.2} />
            <Circle cx={p.x} cy={p.y} r={4 + v(p.value) * 4} fill={v(p.value) >= 0.6 ? colors.green : v(p.value) > 0 ? colors.brand : colors.border} />
          </React.Fragment>
        ))}
      </Svg>
      {onSelect
        ? pts.map((p) => (
            <Pressable key={`t${p.id}`} onPress={() => onSelect(p.id)} accessibilityRole="button" accessibilityLabel={p.name} style={{ position: 'absolute', left: p.x - 22, top: p.y - 22, width: 44, height: 44 }} />
          ))
        : null}
      </View>
    </View>
  );
}
