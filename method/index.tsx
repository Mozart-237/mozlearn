import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '../../components/ui/Button';
import { Card, Pill, ProgressBar, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { fmt } from '../../features/adaptive/logic';
import { METHOD_CATS, METHOD_ITEMS, itemsOf } from '../../features/method/logic';
import { loadRead, setRead } from '../../features/method/repository';
import { Banner, Body, Page, useLoad, useStyles } from '../../features/adaptive/ui';

export default function Methods() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const w = t.wp_c2;
  const router = useRouter();
  const state = useLoad(async (d, uid) => ({ uid, read: await loadRead(d, uid) }));
  const cats = w.cats as Record<string, string>;
  const names = w.methods as Record<string, string>;
  const bodies = w.methodsBody as Record<string, string>;
  return (
    <Page title={w.methodTitle} subtitle={w.methodIntro}>
      <Banner text={w.unreviewed} />
      <Body state={state}>
        {({ uid, read }) => (
          <View style={styles.col}>
            <Text style={styles.strong}>{fmt(w.readCount, { done: read.size, total: METHOD_ITEMS.length })}</Text>
            <ProgressBar value={read.size / METHOD_ITEMS.length} />
            <View style={styles.row}>
              <Button label={w.toolQcm} variant="secondary" icon="calculator-outline" onPress={() => router.push('/method/qcm' as never)} />
              <Button label={w.toolTime} variant="secondary" icon="timer-outline" onPress={() => router.push('/method/time' as never)} />
            </View>
            {METHOD_CATS.map((c) => (
              <View key={c} style={styles.col}>
                <SectionTitle>{cats[c]}</SectionTitle>
                {itemsOf(c).map((m) => (
                  <Card key={m.id} accessibilityLabel={names[m.id]}>
                    <View style={styles.row}><Text style={[styles.strong, { flex: 1 }]}>{names[m.id]}</Text>{read.has(m.id) ? <Pill label={w.isRead} tone="success" icon="checkmark-outline" /> : null}</View>
                    <Text style={styles.body}>{bodies[m.id]}</Text>
                    <Button label={read.has(m.id) ? w.isRead : w.markRead} variant={read.has(m.id) ? 'ghost' : 'secondary'} icon={read.has(m.id) ? 'checkmark-circle' : 'checkmark-circle-outline'}
                      onPress={() => { if (db) setRead(db, uid, m.id, !read.has(m.id)).then(state.reload).catch(() => {}); }} />
                  </Card>
                ))}
              </View>
            ))}
          </View>
        )}
      </Body>
    </Page>
  );
}
