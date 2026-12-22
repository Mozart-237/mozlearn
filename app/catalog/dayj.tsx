import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { ListItem, ProgressBar, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadChecklist, loadDayJ, loadSheet2, saveDayJ, setChecklistDone, type DayJ } from '../../features/catalog2/repository';
import { EVE_ITEMS, lastWeekPlan, progress } from '../../features/catalog2/dayj';
import { Body, Page, fmtDate, useLoad } from '../../features/catalog2/ui';
import { todayLocal } from '../../features/onboarding/repository';
import { MIN_TOUCH, font, spacing } from '../../theme/tokens';
import { makeStyles, useTheme } from '../../theme/ThemeContext';

export default function DayJScreen() {
  const { styles } = useStyles();
  const { colors } = useTheme();
  const { t, lang, db } = useApp();
  const w = t.wp_b1;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [eve, setEve] = useState<Record<string, boolean>>({});
  const [center, setCenter] = useState<DayJ | null>(null);
  const [saved, setSaved] = useState(false);
  const today = todayLocal();
  const state = useLoad(async (d) => {
    if (!id) return null;
    const sheet = await loadSheet2(d, id, lang);
    if (!sheet) return null;
    return { sheet, items: await loadChecklist(d, id, sheet.documents), dayj: await loadDayJ(d, id) };
  }, [id, lang]);

  return (
    <Page title={w.dayjTitle}>
      <Body state={state}>
        {(d) => {
          if (!d) return <StateView kind="empty" title={w.pickExam} />;
          const c = center ?? d.dayj;
          const exam = d.sheet.events.find((e) => e.kind === 'exam' && e.precision === 'day' && !e.estimate && e.start >= today);
          const week = exam ? lastWeekPlan(exam.start, today) : [];
          const check = (row: { key: string; done: boolean }) => (
            <Pressable key={row.key} accessibilityRole="checkbox" accessibilityState={{ checked: row.done }} style={styles.row}
              onPress={async () => { if (db) { await setChecklistDone(db, id!, row.key, !row.done); state.reload(); } }}>
              <Ionicons name={row.done ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
              <Text style={styles.body}>{(row as { label?: string }).label}</Text>
            </Pressable>
          );
          return (
            <View style={styles.col}>
              <Text style={styles.strong}>{d.sheet.row.name}</Text>
              <SectionTitle>{w.dossierTitle}</SectionTitle>
              {d.items.length === 0 ? <Text style={styles.small}>{w.dossierEmpty}</Text> : (
                <>
                  <ProgressBar value={progress(d.items)} />
                  <Text style={styles.small}>{w.progress} : {d.items.filter((x) => x.done).length}/{d.items.length}</Text>
                  {d.items.map(check)}
                </>
              )}
              <SectionTitle>{w.centerTitle}</SectionTitle>
              <Input label={w.centerName} value={c.center} onChangeText={(v) => { setCenter({ ...c, center: v }); setSaved(false); }} />
              <Input label={w.centerAddress} value={c.address} onChangeText={(v) => { setCenter({ ...c, address: v }); setSaved(false); }} multiline />
              <Input label={w.centerNotes} value={c.notes} onChangeText={(v) => { setCenter({ ...c, notes: v }); setSaved(false); }} multiline />
              <Text style={styles.small}>{w.centerHint}</Text>
              <Button label={w.save} variant="secondary" onPress={async () => { if (db) { await saveDayJ(db, id!, c); setSaved(true); } }} />
              {saved && <Text style={styles.small} accessibilityLiveRegion="polite">{w.saved}</Text>}
              <SectionTitle>{w.eveTitle}</SectionTitle>
              <Text style={styles.small}>{w.eveHint}</Text>
              {EVE_ITEMS.map((k) => (
                <Pressable key={k} accessibilityRole="checkbox" accessibilityState={{ checked: !!eve[k] }} style={styles.row} onPress={() => setEve({ ...eve, [k]: !eve[k] })}>
                  <Ionicons name={eve[k] ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
                  <Text style={styles.body}>{w.eve[k]}</Text>
                </Pressable>
              ))}
              <SectionTitle>{w.weekTitle}</SectionTitle>
              {week.length === 0 ? <Text style={styles.small}>{w.noWeek}</Text> : (
                <>
                  <Text style={styles.small}>{w.weekHint} {w.toConfirm}</Text>
                  {week.map((x, i) => <ListItem key={x.date} index={i} icon="time-outline" title={`${fmtDate(x.date, lang)}${x.offset ? ` · J-${x.offset}` : ''}`} subtitle={w.focus[x.focus]} />)}
                </>
              )}
            </View>
          );
        }}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  body: { color: colors.text, fontSize: font.body, flex: 1, lineHeight: 22 },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
