import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import Input from '../../components/ui/Input';
import { StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Chip, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadCountryOptions, loadExamRows, loadFamilies, residenceCountry, setChoice } from '../../features/catalog2/repository';
import { filterExams, residenceMatch, sortExams, stars, type SortKey } from '../../features/catalog2/filters';
import { LEVEL_ORDER, type LevelCode } from '../../features/catalog2/model';
import { Body, Page, fmtDate, go, useLoad } from '../../features/catalog2/ui';
import { todayLocal } from '../../features/onboarding/repository';
import { MIN_TOUCH, spacing, font } from '../../theme/tokens';
import { makeStyles, useTheme } from '../../theme/ThemeContext';

function addMonths(d: string, n: number): string {
  const [y, m, day] = d.split('-').map(Number);
  const x = new Date(Date.UTC(y, m - 1 + n, day));
  return x.toISOString().slice(0, 10);
}

export default function ExploreScreen() {
  const { styles } = useStyles();
  const { colors } = useTheme();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const w = t.wp_b1;
  const [query, setQuery] = useState('');
  const [residence, setResidence] = useState<string | null>(null);
  const [maybe, setMaybe] = useState(true);
  const [family, setFamily] = useState<string | null>(null);
  const [level, setLevel] = useState<LevelCode | null>(null);
  const [minPop, setMinPop] = useState(0);
  const [range, setRange] = useState<0 | 3 | 6>(0);
  const [sort, setSort] = useState<SortKey>('popularity');
  const [showFilters, setShowFilters] = useState(false);
  const state = useLoad(async (d) => ({
    rows: await loadExamRows(d, lang),
    countries: await loadCountryOptions(d, lang),
    families: await loadFamilies(d, lang),
  }), [lang]);

  useEffect(() => {
    if (db) residenceCountry(db).then((iso) => setResidence((cur) => cur ?? iso)).catch(() => {});
  }, [db]);

  const today = todayLocal();
  const rows = useMemo(() => {
    if (!state.data) return [];
    const f = filterExams(state.data.rows, {
      query, residence, includeMaybe: maybe, family, level, minPop,
      dateFrom: range ? today : null, dateTo: range ? addMonths(today, range) : null,
    });
    return sortExams(f, sort, lang);
  }, [state.data, query, residence, maybe, family, level, minPop, range, sort, lang, today]);

  const toggle = async (id: string, on: boolean) => {
    if (!db) return;
    await setChoice(db, id, on);
    state.reload();
  };
  const reset = () => { setQuery(''); setResidence(null); setFamily(null); setLevel(null); setMinPop(0); setRange(0); };

  return (
    <Page title={w.exploreTitle}>
      <Input label={w.searchPlaceholder} value={query} onChangeText={setQuery} icon="search-outline" autoCorrect={false} />
      <View style={styles.bar}>
        <Chip label={w.filters} icon="options-outline" selected={showFilters} onPress={() => setShowFilters((v) => !v)} />
        <Chip label={w.sortPopularity} selected={sort === 'popularity'} onPress={() => setSort('popularity')} />
        <Chip label={w.sortDate} selected={sort === 'date'} onPress={() => setSort('date')} />
        <Chip label={w.sortName} selected={sort === 'name'} onPress={() => setSort('name')} />
      </View>
      <Body state={state}>
        {(d) => (
          <View>
            {showFilters && (
              <View style={styles.filters}>
                <SectionTitle>{w.residence}</SectionTitle>
                <View style={styles.wrap}>
                  <Chip label={w.allCountries} selected={!residence} onPress={() => setResidence(null)} />
                  {d.countries.map((c) => (
                    <Chip key={c.iso2} label={c.name} selected={residence === c.iso2} onPress={() => setResidence(c.iso2)} />
                  ))}
                </View>
                <Chip label={w.includeMaybe} icon={maybe ? 'checkbox-outline' : 'square-outline'} selected={maybe} onPress={() => setMaybe((v) => !v)} />
                <SectionTitle>{w.family}</SectionTitle>
                <View style={styles.wrap}>
                  <Chip label={w.allFamilies} selected={!family} onPress={() => setFamily(null)} />
                  {d.families.map((f) => <Chip key={f.code} label={`${f.code} · ${f.name}`} selected={family === f.code} onPress={() => setFamily(f.code)} />)}
                </View>
                <SectionTitle>{w.level}</SectionTitle>
                <View style={styles.wrap}>
                  <Chip label={w.allLevels} selected={!level} onPress={() => setLevel(null)} />
                  {LEVEL_ORDER.map((l) => <Chip key={l} label={w.levels[l]} selected={level === l} onPress={() => setLevel(l)} />)}
                </View>
                <SectionTitle>{w.popularity}</SectionTitle>
                <View style={styles.wrap}>
                  {[0, 1, 2, 3].map((n) => <Chip key={n} label={n === 0 ? w.allLevels : stars(n)} selected={minPop === n} onPress={() => setMinPop(n)} />)}
                </View>
                <SectionTitle>{w.dateRange}</SectionTitle>
                <View style={styles.wrap}>
                  <Chip label={w.anyDate} selected={range === 0} onPress={() => setRange(0)} />
                  <Chip label={w.next3} selected={range === 3} onPress={() => setRange(3)} />
                  <Chip label={w.next6} selected={range === 6} onPress={() => setRange(6)} />
                </View>
                <Button label={w.resetFilters} variant="ghost" onPress={reset} />
              </View>
            )}
            <Text style={styles.count} accessibilityLiveRegion="polite">{rows.length} {w.resultsCount}</Text>
            {rows.length === 0 ? <StateView kind="empty" title={w.empty} actionLabel={w.resetFilters} onAction={reset} /> : (
              <View style={styles.list}>
                {rows.map((e, i) => {
                  const date = e.nextDate ? fmtDate(e.nextDate, lang) : e.estMonth ? `${w.estimatedIn} · ${fmtDate(e.estMonth, lang)}` : w.noDate;
                  const maybeHere = residence ? residenceMatch(e, residence) === 'maybe' : false;
                  return (
                    <ListItem
                      key={e.id} index={i}
                      title={e.name}
                      subtitle={`${stars(e.pop)} · ${date}${maybeHere ? ` · ${w.maybeNote}` : ''}`}
                      icon="school-outline"
                      onPress={() => go(router, `/catalog/sheet?id=${e.id}`)}
                      right={
                        <View style={styles.right}>
                          {!e.verified && <Pill label={w.reliability[e.rel]} tone={e.rel === 'confirmed' ? 'success' : 'warning'} />}
                          <Pressable
                            onPress={() => toggle(e.id, !e.chosen)}
                            accessibilityRole="button"
                            accessibilityLabel={e.chosen ? w.removeFromPlan : w.addToPlan}
                            style={styles.touch}
                          >
                            <Ionicons name={e.chosen ? 'bookmark' : 'bookmark-outline'} size={22} color={colors.primary} />
                          </Pressable>
                        </View>
                      }
                    />
                  );
                })}
              </View>
            )}
            <View style={styles.links}>
              <Button label={w.hubPlan} variant="secondary" onPress={() => go(router, '/catalog/plan')} />
              <Button label={w.hubCompare} variant="secondary" onPress={() => go(router, '/catalog/compare')} />
            </View>
          </View>
        )}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  filters: { gap: spacing.sm, marginBottom: spacing.lg },
  count: { color: colors.muted, fontSize: font.small, marginBottom: spacing.sm },
  list: { gap: spacing.sm },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  touch: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  links: { gap: spacing.sm, marginTop: spacing.lg },
}));
