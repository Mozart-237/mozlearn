import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { ELEMENTS, FAMILIES, gridPos, periodOf, searchElements, type Element, type Family } from '../../features/tools/periodic';
import { Page, fmt, useStyles } from '../../features/tools/ui';

const CELL = 44;
const useGrid = makeStyles(() => ({
  cell: { width: CELL, height: CELL, borderRadius: radius.sm / 2, alignItems: 'center', justifyContent: 'center', position: 'absolute' },
  sym: { fontSize: 14, fontWeight: '800' },
  num: { fontSize: 9, fontWeight: '600' },
}));

export default function PeriodicTable() {
  const { t, lang } = useApp();
  const w = t.wp_c3;
  const { styles, colors } = useStyles();
  const { styles: g } = useGrid();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Element | null>(null);
  const tone: Record<Family, string> = {
    alkali: colors.dangerSoft, alkaline: colors.warningSoft, transition: colors.primarySoft, post: colors.cardAlt, metalloid: colors.successSoft,
    nonmetal: colors.brandSoft, halogen: colors.heroSoft, noble: colors.primarySoft, lanthanide: colors.successSoft, actinide: colors.dangerSoft, unknown: colors.cardAlt,
  };
  const name = (e: Element) => (lang === 'fr' ? e.fr : e.en);
  const fam = w.pFamilies as Record<string, string>;
  const results = q.trim() ? searchElements(q) : null;

  return (
    <Page title={w.pTitle} subtitle={w.pIntro}>
      <View style={styles.col}>
        <Input label={w.pSearch} value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} accessibilityLabel={w.pSearch} />
        {sel ? (
          <Card accessibilityLabel={`${name(sel)}, ${w.pNumber} ${sel.z}`}>
            <View style={styles.rowBetween}>
              <Text style={styles.big}>{sel.sym}</Text>
              <Button label={w.pClose} variant="ghost" icon="close" onPress={() => setSel(null)} />
            </View>
            <Text style={styles.strong}>{name(sel)}</Text>
            <Text style={styles.body}>{w.pNumber} : {sel.z}</Text>
            <Text style={styles.body}>{w.pMass} : {sel.mass === null ? '—' : fmt(w.pUnit, { v: sel.mass })}</Text>
            <Text style={styles.body}>{w.pPeriod} : {periodOf(sel.z)}</Text>
            <View style={styles.row}><Text style={styles.body}>{w.pFamily} :</Text><Pill label={fam[sel.family]} /></View>
            <Text style={styles.small}>{(w.pMassKind as Record<string, string>)[sel.massKind]}</Text>
          </Card>
        ) : null}
        {results ? (
          results.length === 0 ? <Text style={styles.small} accessibilityLiveRegion="polite">{w.pEmpty}</Text> : (
            <View style={styles.col}>
              {results.map((e) => <ListItem key={e.z} title={`${e.sym} — ${name(e)}`} subtitle={`${e.z} · ${fam[e.family]}`} onPress={() => setSel(e)} />)}
            </View>
          )
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ paddingBottom: spacing.sm }}>
            <View style={{ width: 18 * CELL, height: 9.4 * CELL }}>
              {ELEMENTS.map((e) => {
                const p = gridPos(e.z);
                const top = (p.row - 1) * CELL + (p.row >= 8 ? CELL * 0.4 : 0);
                return (
                  <Pressable key={e.z} onPress={() => setSel(e)} accessibilityRole="button" accessibilityLabel={`${name(e)}, ${e.sym}, ${e.z}`}
                    style={[g.cell, { left: (p.col - 1) * CELL, top, backgroundColor: tone[e.family], borderWidth: sel?.z === e.z ? 2 : 0, borderColor: colors.brand }]}>
                    <Text style={[g.num, { color: colors.muted }]}>{e.z}</Text>
                    <Text style={[g.sym, { color: colors.text }]}>{e.sym}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        )}
        <View style={styles.row}>{FAMILIES.map((f) => (
          <View key={f} style={[styles.row, { gap: spacing.xs }]}>
            <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: tone[f], borderWidth: 1, borderColor: colors.border }} />
            <Text style={styles.small}>{fam[f]}</Text>
          </View>
        ))}</View>
        <Text style={styles.small}>{w.pNames}</Text>
      </View>
    </Page>
  );
}
