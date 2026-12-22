import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Chip, ListItem, Pill } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { lastSeen, listChoices, markUpdatesSeen, recentChanges } from '../../features/catalog2/repository';
import { Body, Page, fmtDate, go, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function UpdatesScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const w = t.wp_b1;
  const [mine, setMine] = useState(false);
  const state = useLoad(async (d) => ({
    changes: await recentChanges(d, lang),
    seen: await lastSeen(d),
    choices: await listChoices(d),
  }), [lang]);
  const val = (a: string | null, b: string | null) => (a ? `${fmtDate(a, lang)}${b ? ` → ${fmtDate(b, lang)}` : ''}` : w.notProvided);

  return (
    <Page title={w.updatesTitle} subtitle={w.updatesIntro}>
      <Body state={state}>
        {(d) => {
          const list = d.changes.filter((c) => !mine || d.choices.includes(c.examId));
          return (
            <View style={styles.col}>
              <View style={styles.wrap}>
                <Chip label={w.allUpdates} selected={!mine} onPress={() => setMine(false)} />
                <Chip label={w.mineUpdates} selected={mine} onPress={() => setMine(true)} />
              </View>
              {list.length === 0 ? <StateView kind="empty" title={w.noUpdates} /> : list.map((c, i) => (
                <ListItem key={c.id} index={i} icon="refresh-outline" title={`${c.examName} · ${c.kind}`}
                  subtitle={`${w.changeKinds[c.change]} · ${w.oldValue} ${val(c.oldStart, c.oldEnd)} · ${w.newValue} ${val(c.newStart, c.newEnd)}`}
                  onPress={() => go(router, `/catalog/sheet?id=${c.examId}`)}
                  right={c.changedAt > d.seen ? <Pill label={w.newSince} tone="brand" /> : undefined} />
              ))}
              <Text style={styles.small}>{w.toConfirm}</Text>
              {list.length > 0 && <Button label={w.markSeen} variant="secondary" onPress={async () => { if (db) { await markUpdatesSeen(db, list.map((c) => c.examId)); state.reload(); } }} />}
            </View>
          );
        }}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
