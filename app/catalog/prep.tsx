import React from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { StateView } from '../../components/ui/Layout';
import { Card, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadDocs, loadMethods } from '../../features/catalog2/repository';
import { Body, Page, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function PrepScreen() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b1;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const state = useLoad(async (d) => (id ? { docs: await loadDocs(d, id), methods: await loadMethods(d, id) } : { docs: [], methods: [] }), [id]);
  return (
    <Page title={w.docsTitle} subtitle={w.docsIntro}>
      <Body state={state}>
        {(d) => d.docs.length === 0 && d.methods.length === 0 ? <StateView kind="empty" title={w.empty} /> : (
          <View style={styles.col}>
            {d.docs.length > 0 && <SectionTitle>{w.docsTitle}</SectionTitle>}
            {d.docs.map((x, i) => (
              <ListItem key={x.id} index={i} icon="document-text-outline" title={`${x.year} · ${x.title}`}
                subtitle={`${(w.docKinds as Record<string, string>)[x.kind] ?? x.kind} · ${x.sourceName}${x.pages ? ` · ${x.pages} ${w.docPages}` : ''} · ${x.sizeBytes ? `${Math.round(x.sizeBytes / 1024)} Ko` : w.docSizeUnknown}`}
                right={<Pill label={x.downloaded ? w.docsOffline : w.docUrlMissing} tone={x.downloaded ? 'success' : 'warning'} />} />
            ))}
            {d.methods.length > 0 && <SectionTitle>{w.methodTitle}</SectionTitle>}
            {d.methods.length > 0 && <Text style={styles.small}>{w.methodIntro}</Text>}
            {d.methods.map((m) => (
              <Card key={m.id}>
                <Text style={styles.strong}>{m.title}</Text>
                {m.points.map((p, i) => <Text key={i} style={styles.body}>• {p}</Text>)}
                <Text style={styles.small}>{w.methodSource} : {m.source}</Text>
              </Card>
            ))}
          </View>
        )}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700', marginBottom: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
