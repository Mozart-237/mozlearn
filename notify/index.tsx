import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { deleteNotification, generateLocal, listNotifications, markAllRead, markRead, requireUser } from '../../features/notify/repository';
import { fill, groupNotifications } from '../../features/notify/logic';
import { categoryLabel, renderNotification } from '../../features/notify/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  title: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  body: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm, alignItems: 'center' },
  msg: { color: colors.text, fontSize: font.small, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function NotifyCenter() {
  const { styles } = useStyles();
  const { t, db, lang } = useApp();
  const c = t.wp_j;
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    return { u, groups: groupNotifications(await listNotifications(db!, u)) };
  }, [db]);
  const check = useCallback(async () => {
    const n = await generateLocal(db!, data!.u);
    setMsg(n > 0 ? fill(c.nCheckDone, { n }) : c.nCheckNone); reload();
  }, [db, data, c, reload]);
  const header = <ScreenHeader title={c.nTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const unread = data.groups.reduce((a, g) => a + g.unread, 0);
  const dayText = (d: string) => { try { return new Date(`${d}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long' }); } catch { return d; } };
  return (
    <Screen>
      {header}
      <View style={styles.row}>
        <Pill label={unread ? fill(c.nUnread, { n: unread }) : c.nAllRead} tone={unread ? 'brand' : 'success'} />
      </View>
      <View style={styles.row}>
        <Button label={c.nCheck} variant="secondary" icon="refresh-outline" onPress={check} />
        <Button label={c.nPrefs} variant="ghost" icon="settings-outline" onPress={() => router.push('/notify/prefs')} />
        {unread ? <Button label={c.nMarkAll} variant="ghost" onPress={async () => { await markAllRead(db!, data.u); reload(); }} /> : null}
      </View>
      {msg ? <Text style={styles.msg} accessibilityLiveRegion="polite">{msg}</Text> : null}
      {data.groups.length === 0 ? <StateView kind="empty" title={c.nEmptyTitle} body={c.nEmptyBody} /> : null}
      {data.groups.map((g) => (
        <View key={g.key} style={styles.gap}>
          <SectionTitle>{`${dayText(g.day)} · ${categoryLabel(c, g.category)}${g.items.length > 1 ? ` · ${fill(c.nGroup, { n: g.items.length })}` : ''}`}</SectionTitle>
          {g.items.map((r) => {
            const x = renderNotification(c, r);
            return (
              <Card key={r.id} accessibilityLabel={x.title}>
                <Text style={styles.title}>{x.title}</Text>
                {x.body ? <Text style={styles.body}>{x.body}</Text> : null}
                <View style={styles.row}>
                  {r.readAt == null ? <Pill label={c.nUnreadTag} tone="brand" /> : null}
                  {r.readAt == null ? <Button label={c.nMarkRead} variant="ghost" onPress={async () => { await markRead(db!, data.u, [r.id]); reload(); }} /> : null}
                  <Button label={c.nDelete} variant="ghost" onPress={async () => { await deleteNotification(db!, data.u, r.id); reload(); }} />
                </View>
              </Card>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
