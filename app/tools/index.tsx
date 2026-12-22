import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ListItem } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { entries_c3 } from '../../features/hub/entries/c3';
import { Note, Page, useStyles } from '../../features/tools/ui';

export default function ToolsIndex() {
  const { t } = useApp();
  const router = useRouter();
  const { styles } = useStyles();
  const w = t.wp_c3;
  return (
    <Page title={w.toolsTitle} subtitle={w.toolsIntro}>
      <View style={styles.col}>
        {entries_c3.filter((e) => e.route !== '/tools').map((e, i) => (
          <ListItem key={e.id} index={i} title={e.title(t)} subtitle={e.subtitle?.(t)} icon={e.icon as never} onPress={() => router.push(e.route as never)} />
        ))}
        <Note text={w.unreviewed} />
      </View>
    </Page>
  );
}
