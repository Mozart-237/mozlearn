import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StateView } from '../../components/ui/Layout';
import { Card, Chip, ListItem, Pill, SectionTitle, Toggle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { generateDueNotifications, listChoices, loadCalendarEvents, loadCountryOptions, loadExamRows, remindersEnabled, residenceCountry, setRemindersEnabled } from '../../features/catalog2/repository';
import { buildCalendar, groupByMonth, monthLabel } from '../../features/catalog2/calendar';
import { residenceMatch } from '../../features/catalog2/filters';
import type { EventKind } from '../../features/catalog2/model';
import { Body, Page, fmtDate, go, useLoad } from '../../features/catalog2/ui';
import { todayLocal } from '../../features/onboarding/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const KINDS: EventKind[] = ['reg_open', 'reg_close', 'exam', 'oral', 'results'];

export default function CalendarScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const w = t.wp_b1;
  const [mine, setMine] = useState(false);
  const [iso, setIso] = useState<string | null>(null);
  const [kind, setKind] = useState<EventKind | null>(null);
  const [newCount, setNewCount] = useState(0);
  const today = todayLocal();
  const state = useLoad(async (d) => ({
    events: await loadCalendarEvents(d),
    rows: await loadExamRows(d, lang),
    choices: await listChoices(d),
    countries: await loadCountryOptions(d, lang),
    reminders: await remindersEnabled(d),
  }), [lang]);

  useEffect(() => { if (db) residenceCountry(db).then((c) => setIso((cur) => cur ?? c)).catch(() => {}); }, [db]);
  useEffect(() => {
    if (!db || !state.data?.reminders) return;
    generateDueNotifications(db, today).then(setNewCount).catch(() => {});
  }, [db, state.data?.reminders, today]);

  const groups = useMemo(() => {
    if (!state.data) return [];
    const byId = new Map(state.data.rows.map((r) => [r.id, r]));
    const ok = (id: string) => {
      const r = byId.get(id);
      if (!r) return false;
      if (mine && !state.data!.choices.includes(id)) return false;
      if (iso && residenceMatch(r, iso) === 'no') return false;
      return true;
    };
    const ev = state.data.events.filter((e) => ok(e.examId));
    return groupByMonth(buildCalendar(ev, { today, horizonDays: 500, kinds: kind ? [kind] : undefined })).map((g) => ({ ...g, byId }));
  }, [state.data, mine, iso, kind, today]);

  return (
    <Page title={w.calendarScreen} subtitle={w.calendarIntro}>
      <Body state={state}>
        {(d) => (
          <View style={styles.col}>
            <Card>
              <Toggle value={d.reminders} label={w.remindersOn} onChange={async (v) => { if (db) { await setRemindersEnabled(db, v); state.reload(); } }} />
              <Text style={styles.small}>{w.remindersBody}</Text>
              {newCount > 0 && <Text style={styles.small}>{newCount} {w.generated}</Text>}
            </Card>
            <View style={styles.wrap}>
              <Chip label={w.allExams} selected={!mine} onPress={() => setMine(false)} />
              <Chip label={w.onlyMine} selected={mine} onPress={() => setMine(true)} />
            </View>
            <View style={styles.wrap}>
              <Chip label={w.allCountries} selected={!iso} onPress={() => setIso(null)} />
              {d.countries.map((c) => <Chip key={c.iso2} label={c.name} selected={iso === c.iso2} onPress={() => setIso(c.iso2)} />)}
            </View>
            <View style={styles.wrap}>
              <Chip label={w.allKinds} selected={!kind} onPress={() => setKind(null)} />
              {KINDS.map((k) => <Chip key={k} label={w.eventKinds[k]} selected={kind === k} onPress={() => setKind(k)} />)}
            </View>
            {groups.length === 0 ? <StateView kind="empty" title={w.noEntries} /> : groups.map((g) => (
              <View key={g.month} style={styles.col}>
                <SectionTitle>{monthLabel(g.month, lang)}</SectionTitle>
                {g.entries.map((e) => {
                  const r = g.byId.get(e.examId);
                  const when = e.precision === 'day' ? fmtDate(e.start, lang) : `${w.approx} ${fmtDate(e.start, lang)}`;
                  return (
                    <ListItem key={e.id} title={`${r?.name ?? e.examId}`}
                      subtitle={`${w.eventKinds[e.kind]} · ${when}${e.daysLeft !== null ? ` · ${e.daysLeft === 0 ? w.today : `${w.inDays} ${e.daysLeft} ${w.daysWord}`}` : ''}`}
                      icon="calendar-outline" onPress={() => go(router, `/catalog/sheet?id=${e.examId}`)}
                      right={<Pill label={e.mention === 'confirmed' ? w.reliability.confirmed : `${w.reliability.estimate} · ${w.toConfirm}`} tone={e.mention === 'confirmed' ? 'success' : 'warning'} />} />
                  );
                })}
              </View>
            ))}
          </View>
        )}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
