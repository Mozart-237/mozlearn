// Lot b2 : aides d'interface partagées (chargement, listes de tâches, rappels, sélecteurs).
import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, Chip, ProgressBar, Skeleton, Toggle } from '../../components/ui/Display';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { todayLocal } from '../onboarding/repository';
import { addTask, currentUserId, deleteRow, ensureTemplate, getReminder, loadTasks, setReminder, setTaskDone, type Row } from './store';
import { isoDate, progress, templateKeys } from './logic';

export { todayLocal };

/** Charge des données pour l'utilisateur courant ; recharge au retour sur l'écran. */
export function useLoad<T>(fn: (db: SQLiteDatabase, userId: string) => Promise<T>, deps: unknown[] = []) {
  const { db } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const run = useCallback(() => {
    if (!db) return () => {};
    let off = false;
    setFailed(false);
    (async () => {
      const uid = await currentUserId(db);
      if (!uid) throw new Error('no user');
      return fn(db, uid);
    })().then((v) => { if (!off) setData(v); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, tick, ...deps]);
  useFocusEffect(run);
  return { data, failed, reload: () => setTick((n) => n + 1) };
}

/** Identifiant de l'utilisateur courant (null tant que non chargé). */
export function useUserId(): string | null {
  const { db } = useApp();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { if (db) currentUserId(db).then(setId).catch(() => setId(null)); }, [db]);
  return id;
}

export function Page({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const { t } = useApp();
  const router = useRouter();
  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} onBack={() => router.back()} backLabel={t.wp_b2.back} />
      {children}
    </Screen>
  );
}

export function Body<T>({ state, children }: { state: { data: T | null; failed: boolean; reload: () => void }; children: (d: T) => React.ReactNode }) {
  const { t } = useApp();
  if (state.failed) return <StateView kind="error" title={t.wp_b2.error} actionLabel={t.wp_b2.retry} onAction={state.reload} />;
  if (state.data === null) {
    return (
      <View accessibilityLabel={t.wp_b2.loading} style={{ gap: spacing.md }}>
        <Skeleton height={64} /><Skeleton height={64} /><Skeleton height={64} />
      </View>
    );
  }
  return <>{children(state.data)}</>;
}

export function go(router: ReturnType<typeof useRouter>, path: string) { router.push(path as never); }

/** Ligne de pastilles pour choisir une valeur dans une liste fermée. */
export function Choice({ label, value, options, labels, onChange }: { label: string; value: string; options: readonly string[]; labels: Record<string, string>; onChange: (v: string) => void }) {
  const { styles } = useStyles();
  return (
    <View style={styles.col}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.wrap}>{options.map((o) => <Chip key={o} label={labels[o] ?? o} selected={o === value} onPress={() => onChange(o)} />)}</View>
    </View>
  );
}

export function Note({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'warning' }) {
  const { styles } = useStyles();
  return <Text style={tone === 'warning' ? styles.warn : styles.small}>{text}</Text>;
}

/** Bandeau « simulation » / « exemple » : jamais de donnée présentée comme réelle sans le dire. */
export function Banner({ text }: { text: string }) {
  const { styles } = useStyles();
  return <View style={styles.banner} accessibilityRole="alert"><Text style={styles.bannerText}>{text}</Text></View>;
}

/** Rappel quotidien stocké dans la table `reminders` du socle (l'envoi est assuré par le lot notifications). */
export function ReminderToggle({ kind, label, hour = 8 }: { kind: string; label: string; hour?: number }) {
  const { db, t } = useApp();
  const uid = useUserId();
  const [on, setOn] = useState(false);
  useEffect(() => { if (db && uid) getReminder(db, uid, kind).then((r) => setOn(!!r?.enabled)).catch(() => {}); }, [db, uid, kind]);
  if (!db || !uid) return null;
  return (
    <View>
      <Toggle label={`${label} (${String(hour).padStart(2, '0')}:00)`} value={on} onChange={(v) => { setOn(v); setReminder(db, uid, kind, hour, 0, v).catch(() => setOn(!v)); }} />
      <Note text={t.wp_b2.reminderNote} />
    </View>
  );
}

/** Liste de tâches : modèle (clés traduites) + éléments personnels, avec progression. */
export function TaskChecklist({ listId, allowDue = false }: { listId: string; allowDue?: boolean }) {
  const { styles } = useStyles();
  const { db, t } = useApp();
  const w = t.wp_b2;
  const keys = templateKeys(listId);
  const state = useLoad(async (d, uid) => { await ensureTemplate(d, uid, listId, keys); return { uid, tasks: await loadTasks(d, uid, listId) }; }, [listId]);
  const [label, setLabel] = useState('');
  const [due, setDue] = useState('');
  const [err, setErr] = useState(false);
  const tpl = w.tpl as Record<string, string>;
  const name = (r: Row) => (r.tpl_key ? tpl[`${listId.startsWith('schol:') ? 'schol' : listId}_${r.tpl_key}`] ?? String(r.tpl_key) : String(r.label ?? ''));
  return (
    <Body state={state}>
      {({ uid, tasks }) => {
        const p = progress(tasks as { done: number | null }[]);
        return (
          <View style={styles.col}>
            <Card>
              <Text style={styles.strong}>{w.progress}: {p.done}/{p.total} ({p.pct}%)</Text>
              <ProgressBar value={p.pct / 100} />
            </Card>
            {tasks.map((r) => (
              <Card key={r.id} accessibilityLabel={name(r)}>
                <Toggle label={name(r)} value={r.done === 1} onChange={(v) => { if (db) setTaskDone(db, uid, r.id, v).then(state.reload).catch(() => {}); }} />
                {r.due_date ? <Text style={styles.small}>{w.dueOn} {String(r.due_date)}</Text> : null}
                {!r.tpl_key ? <Button label={w.remove} variant="ghost" icon="trash-outline" onPress={() => { if (db) deleteRow(db, 'b2_tasks', uid, r.id).then(state.reload).catch(() => {}); }} /> : null}
              </Card>
            ))}
            <Input label={w.addItem} value={label} onChangeText={(v) => { setLabel(v); setErr(false); }} error={err ? w.invalidItem : undefined} />
            {allowDue ? <Input label={`${w.dueDate} (AAAA-MM-JJ)`} value={due} onChangeText={setDue} autoCapitalize="none" keyboardType="numbers-and-punctuation" /> : null}
            <Button label={w.add} icon="add-circle-outline" onPress={() => {
              if (!label.trim() || (due && !isoDate(due))) { setErr(true); return; }
              if (db) addTask(db, uid, listId, label, due || null).then(() => { setLabel(''); setDue(''); state.reload(); }).catch(() => setErr(true));
            }} />
          </View>
        );
      }}
    </Body>
  );
}

export const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { color: colors.muted, fontSize: font.small, fontWeight: '700' },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  warn: { color: colors.warning, fontSize: font.small, lineHeight: 20, fontWeight: '600' },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700', marginBottom: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  banner: { backgroundColor: colors.warningSoft, borderColor: colors.warning, borderWidth: 1, borderRadius: 12, padding: spacing.md },
  bannerText: { color: colors.text, fontSize: font.small, lineHeight: 20, fontWeight: '600' },
}));
