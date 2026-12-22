import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { layoutMindMap, wrapLabel, type MindMapData } from '../../features/study/mindmap';
import { useTheme } from '../../theme/ThemeContext';

// Carte mentale en SVG : nœuds et liens à partir d'un JSON { nodes, links }. Clair/sombre via le thème.
export default function MindMapView({ data, accessibilityLabel }: { data: MindMapData; accessibilityLabel: string }) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const size = 420;
  const layout = useMemo(() => layoutMindMap(data, { width: size, height: size }), [data]);
  const levelColor = [colors.primary, colors.brand, colors.success, colors.info];
  return (
    <View accessible accessibilityLabel={accessibilityLabel}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
        <Svg width={size} height={size} viewBox={`0 0 ${layout.width} ${layout.height}`}>
          {layout.edges.map((e, i) => (
            <Line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={colors.border} strokeWidth={selected && (e.from === selected || e.to === selected) ? 2.5 : 1.5} />
          ))}
          {layout.nodes.map((n) => {
            const lines = wrapLabel(n.label, n.level === 0 ? 12 : 13);
            const w = Math.max(...lines.map((l) => l.length)) * (n.level === 0 ? 7.2 : 6.2) + 16;
            const h = lines.length * 14 + 12;
            const fill = levelColor[Math.min(n.level, levelColor.length - 1)];
            const active = selected === n.id;
            return (
              <G key={n.id} onPress={() => setSelected(active ? null : n.id)}>
                <Rect x={n.x - w / 2} y={n.y - h / 2} width={w} height={h} rx={12} fill={n.level === 0 ? fill : colors.card} stroke={fill} strokeWidth={active ? 3 : 1.6} />
                {lines.map((l, i) => (
                  <SvgText
                    key={i}
                    x={n.x}
                    y={n.y - ((lines.length - 1) * 14) / 2 + i * 14 + 4}
                    fontSize={n.level === 0 ? 12 : 10.5}
                    fontWeight={n.level <= 1 ? '700' : '500'}
                    fill={n.level === 0 ? colors.onPrimary : colors.text}
                    textAnchor="middle"
                  >
                    {l}
                  </SvgText>
                ))}
              </G>
            );
          })}
          {layout.nodes.length === 0 ? <Circle cx={size / 2} cy={size / 2} r={0} /> : null}
        </Svg>
      </ScrollView>
    </View>
  );
}
