import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, ListItem, Pill, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { countQuestions, listQuestions, loadQBankOptions, type QBankOptions, type QBankRow } from '../../features/qbank/repository';
import { EMPTY_QBANK_FILTERS, QUALITY_STATUSES, activeFilterCount, type QBankFilters } from '../../features/qbank/filters';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const PAGE = 25;

const useStyles = makeStyles((colors) => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  count: { color: colors.muted, fontSize: font.small, fontWeight: '700', marginBottom: spacing.md },
  sub: { color: colors.muted, fontSize: font.caption, fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.sm },
  pills: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' },
  more: { marginTop: spacing.md },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
}));

export default function QBankHome() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const [options, setOptions] = useState<QBankOptions | null>(null);
  const [filters, setFilters] = useState<QBankFilters>(EMPTY_QBANK_FILTERS);
  const [rows, setRows] = useState<QBankRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const [showFilters, setShowFilters] = useState(true);

  useEffect(() => {
    if (db) loadQBankOptions(db, lang).then(setOptions).catch(() => setFailed(true));
  }, [db, lang]);

  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    Promise.all([listQuestions(db, filters, lang, PAGE, 0), countQuestions(db, filters)])
      .then(([r, n]) => {
        setRows(r);
        setTotal(n);
      })
      .catch(() => setFailed(true));
  }, [db, filters, lang]);
  useEffect(load, [load]);

  const more = async () => {
    if (!db || !rows) return;
    const next = await listQuestions(db, filters, lang, PAGE, rows.length).catch(() => []);
    setRows([...rows, ...next]);
  };
  const set = (patch: Partial<QBankFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const header = <ScreenHeader title={c.qbankTitle} onBack={() => router.back()} backLabel={t.common.back} right={undefined} />;
  if (failed) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      </Screen>
    );
  }
  const subject = options?.subjects.find((s) => s.id === filters.subjectId);
  const n = activeFilterCount(filters);

  return (
    <Screen>
      {header}
      <View style={styles.head}>
        <Pill label={`${c.filters}${n ? ` (${n})` : ''}`} tone={n ? 'brand' : 'primary'} icon="options" />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button label={showFilters ? c.hideFilters : c.showFilters} variant="ghost" onPress={() => setShowFilters(!showFilters)} />
          {n > 0 ? <Button label={c.resetFilters} variant="ghost" onPress={() => setFilters(EMPTY_QBANK_FILTERS)} /> : null}
        </View>
      </View>

      {showFilters ? (
        <Card style={{ marginTop: spacing.md }}>
          <Input label={c.search} value={filters.search} onChangeText={(v) => set({ search: v })} autoCapitalize="none" autoCorrect={false} icon="search" />
          <Text style={styles.sub}>{c.subject}</Text>
          {options ? (
            <View style={styles.chips}>
              <Chip label={c.all} selected={!filters.subjectId} onPress={() => set({ subjectId: null, topicId: null })} />
              {options.subjects.map((s) => (
                <Chip key={s.id} label={s.name} selected={filters.subjectId === s.id} onPress={() => set({ subjectId: s.id, topicId: null })} />
              ))}
            </View>
          ) : (
            <Skeleton height={36} radiusSize={18} />
          )}
          {subject ? (
            <>
              <Text style={styles.sub}>{c.chapter}</Text>
              <View style={styles.chips}>
                <Chip label={c.all} selected={!filters.topicId} onPress={() => set({ topicId: null })} />
                {subject.topics.map((tp) => (
                  <Chip key={tp.id} label={`${tp.name} (${tp.count})`} selected={filters.topicId === tp.id} onPress={() => set({ topicId: tp.id })} />
                ))}
              </View>
            </>
          ) : null}
          <Text style={styles.sub}>{c.difficulty}</Text>
          <View style={styles.chips}>
            <Chip label={c.all} selected={!filters.difficulty} onPress={() => set({ difficulty: null })} />
            {[1, 2, 3, 4, 5].map((d) => (
              <Chip key={d} label={String(d)} selected={filters.difficulty === d} onPress={() => set({ difficulty: d })} />
            ))}
          </View>
          <Text style={styles.sub}>{c.frequency}</Text>
          <View style={styles.chips}>
            <Chip label={c.all} selected={filters.minFrequency === 0} onPress={() => set({ minFrequency: 0 })} />
            <Chip label={t.exercises.freqCommon} selected={filters.minFrequency === 2} onPress={() => set({ minFrequency: 2 })} />
            <Chip label={t.exercises.freqVeryCommon} selected={filters.minFrequency === 3} onPress={() => set({ minFrequency: 3 })} />
          </View>
          <Text style={styles.sub}>{c.reviewState}</Text>
          <View style={styles.chips}>
            <Chip label={c.all} selected={filters.quality === 'all' && filters.review === 'all'} onPress={() => set({ quality: 'all', review: 'all' })} />
            <Chip label={c.reviewedOnly} selected={filters.review === 'reviewed'} onPress={() => set({ review: 'reviewed', quality: 'all' })} />
            <Chip label={c.unreviewedOnly} selected={filters.review === 'unreviewed'} onPress={() => set({ review: 'unreviewed', quality: 'all' })} />
          </View>
          <Text style={styles.sub}>{c.qualityStatus}</Text>
          <View style={styles.chips}>
            {QUALITY_STATUSES.map((s) => (
              <Chip key={s} label={c.status[s]} selected={filters.quality === s} onPress={() => set({ quality: filters.quality === s ? 'all' : s, review: 'all' })} />
            ))}
          </View>
          <View style={{ marginTop: spacing.md }}>
            <Toggle value={filters.favoritesOnly} onChange={(v) => set({ favoritesOnly: v })} label={c.favoritesOnly} />
          </View>
        </Card>
      ) : null}

      <SectionTitle>{c.questionsTitle}</SectionTitle>
      {!rows ? (
        <>
          <Skeleton height={64} radiusSize={16} style={{ marginBottom: 10 }} />
          <Skeleton height={64} radiusSize={16} />
        </>
      ) : rows.length === 0 ? (
        <StateView kind="empty" title={c.noMatch} body={c.noMatchBody} actionLabel={n ? c.resetFilters : undefined} onAction={n ? () => setFilters(EMPTY_QBANK_FILTERS) : undefined} />
      ) : (
        <>
          <Text style={styles.count}>{total} {c.questionsShort}</Text>
          {rows.map((r, i) => (
            <ListItem
              key={r.id}
              index={i}
              title={r.statement.replace(/\s+/g, ' ').slice(0, 90)}
              subtitle={`${r.topicName} · ${c.difficulty} ${r.difficulty}/5`}
              icon={r.favorite ? 'star' : 'help-circle-outline'}
              tone={r.favorite ? 'warning' : 'primary'}
              right={
                <View style={styles.pills}>
                  {r.reports > 0 ? <Pill label={String(r.reports)} tone="danger" icon="flag" /> : null}
                  <Pill label={c.status[r.quality]} tone={r.quality === 'approved' ? 'success' : r.quality === 'needs_fix' ? 'danger' : 'warning'} />
                </View>
              }
              onPress={() => router.push({ pathname: '/qbank/question', params: { id: r.id } })}
            />
          ))}
          {rows.length < total ? <Button label={c.loadMore} variant="secondary" fullWidth onPress={more} style={styles.more} /> : null}
        </>
      )}
      <View style={{ marginTop: spacing.xl }}>
        <Button label={c.qualityTitle} icon="shield-checkmark-outline" variant="secondary" fullWidth onPress={() => router.push('/qbank/quality')} />
      </View>
    </Screen>
  );
}
