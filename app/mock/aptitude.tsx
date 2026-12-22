import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { Card, Chip, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { FadeIn } from '../../components/ui/Motion';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { listAptitudeRuns, type AptRunSummary } from '../../features/mock/repository';
import { APT_BANK, APT_TYPES, type AptType } from '../../features/mock/aptitude';
import { fmtDate } from '../../features/mock/ui/format';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { View } from 'react-native';

const useStyles = makeStyles((colors) => ({
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  warn: { color: colors.warning, fontSize: font.small, fontWeight: '700', marginTop: spacing.sm },
  cta: { marginTop: spacing.xl },
}));

const COUNTS = [10, 20];

export default function AptitudeSetup() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const [types, setTypes] = useState<AptType[]>(['sequence', 'speed']);
  const [count, setCount] = useState(10);
  const [runs, setRuns] = useState<AptRunSummary[]>([]);

  useEffect(() => {
    if (db) listAptitudeRuns(db, 5).then(setRuns).catch(() => setRuns([]));
  }, [db]);

  const label: Record<AptType, string> = { sequence: c.aptSequence, logic: c.aptLogic, speed: c.aptSpeed, verbal: c.aptVerbal };
  const available = APT_BANK.filter((i) => types.includes(i.type)).length;
  const toggle = (k: AptType) => setTypes((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));

  return (
    <Screen>
      <ScreenHeader title={c.aptTitle} onBack={() => router.back()} backLabel={t.common.back} />
      <FadeIn>
        <Card>
          <Pill label={c.exampleTag} tone="warning" icon="information-circle" />
          <Text style={[styles.hint, { marginTop: spacing.sm, marginBottom: 0 }]}>{c.aptExampleNote}</Text>
        </Card>
      </FadeIn>
      <SectionTitle>{c.aptTypes}</SectionTitle>
      <View style={styles.chips}>
        {APT_TYPES.map((k) => (
          <Chip key={k} label={label[k]} selected={types.includes(k)} onPress={() => toggle(k)} />
        ))}
      </View>
      {types.includes('verbal') ? <Text style={styles.hint}>{c.aptVerbalFrench}</Text> : null}
      <SectionTitle>{c.aptCount}</SectionTitle>
      <View style={styles.chips}>
        {COUNTS.map((n) => (
          <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCount(n)} />
        ))}
      </View>
      {available < count ? <Text style={styles.warn}>{c.aptFewItems.replace('{n}', String(available))}</Text> : null}
      <Button
        label={c.begin}
        icon="play"
        variant="brand"
        fullWidth
        disabled={types.length === 0}
        style={styles.cta}
        onPress={() => router.push({ pathname: '/mock/aptitude-run', params: { types: types.join(','), count: String(count), r: String(Date.now()) } })}
      />
      <SectionTitle>{c.historyTitle}</SectionTitle>
      {runs.length === 0 ? (
        <Card>
          <Text style={styles.hint}>{c.aptHistoryEmpty}</Text>
        </Card>
      ) : (
        runs.map((r, i) => (
          <ListItem
            key={r.id}
            index={i}
            title={`${r.correct} / ${r.total}`}
            subtitle={`${fmtDate(r.startedAt, lang)} · ${r.types.map((k) => label[k as AptType] ?? k).join(', ')}`}
            icon="flash-outline"
            tone={r.expired ? 'warning' : 'success'}
          />
        ))
      )}
    </Screen>
  );
}
