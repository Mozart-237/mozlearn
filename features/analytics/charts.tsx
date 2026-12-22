import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { makeStyles } from '../../theme/ThemeContext';
import { font, spacing } from '../../theme/tokens';
import type { Messages } from '../../i18n';
import { linePath, summarize, trend } from './stats';

const useStyles = makeStyles((colors) => ({
  title: { color: colors.text, fontSize: font.body, fontWeight: '800', marginBottom: spacing.xs },
  desc: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
}));

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** Description textuelle d'une courbe (accessibilité) : uniquement les valeurs réelles de la série. */
export function describeChart(c: Messages['wp_f'], name: string, values: (number | null)[]): string {
  const s = summarize(values);
  if (!s) return `${name} : ${c.dChartNone}`;
  const tr = trend(values);
  const label = tr === 'up' ? c.dTrendUp : tr === 'down' ? c.dTrendDown : tr === 'flat' ? c.dTrendFlat : c.dTrendNone;
  return fill(c.dChartDesc, { name, n: s.count, first: s.first, last: s.last, min: s.min, max: s.max, trend: label });
}

/** Courbe SVG légère ; la description textuelle est affichée et sert de libellé d'accessibilité. */
export function LineChart({ c, name, values, height = 120, yMax }: { c: Messages['wp_f']; name: string; values: (number | null)[]; height?: number; yMax?: number }) {
  const { styles, colors } = useStyles();
  const W = 300;
  const { d, points } = linePath(values, W, height, 10, yMax);
  const text = describeChart(c, name, values);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={text}>
      <Text style={styles.title}>{name}</Text>
      {points.length === 0 ? null : (
        <Svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none">
          <Line x1={10} y1={height - 10} x2={W - 10} y2={height - 10} stroke={colors.border} strokeWidth={1} />
          <Path d={d} stroke={colors.primary} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {points.length <= 40 ? points.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={3} fill={colors.primary} />) : null}
        </Svg>
      )}
      <Text style={styles.desc}>{text}</Text>
    </View>
  );
}
