import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import { Card, Chip, Pill } from '../../components/ui/Display';
import { StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { filterGlossary } from '../../features/tools/glossary';
import { loadGlossary } from '../../features/tools/repository';
import { Body, Page, useLoad, useStyles } from '../../features/tools/ui';

export default function Glossary() {
  const { t, lang } = useApp();
  const w = t.wp_c3;
  const { styles } = useStyles();
  const state = useLoad((d) => loadGlossary(d));
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const cats = w.gCats as Record<string, string>;
  return (
    <Page title={w.gTitle} subtitle={w.gIntro}>
      <View style={styles.col}>
        <Input label={w.gSearch} value={q} onChangeText={setQ} autoCorrect={false} accessibilityLabel={w.gSearch} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          <Chip label={w.gAll} selected={cat === null} onPress={() => setCat(null)} />
          {Object.keys(cats).map((c) => <Chip key={c} label={cats[c]} selected={cat === c} onPress={() => setCat(c)} />)}
        </ScrollView>
        <Body state={state}>
          {(all) => {
            const list = filterGlossary(all, lang, q, cat);
            if (list.length === 0) return <StateView kind="empty" title={w.gEmpty} />;
            return (
              <View style={styles.col}>
                {list.map((e) => (
                  <Card key={e.id} accessibilityLabel={`${e.term[lang]} : ${e.definition[lang]}`}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.strong}>{e.term[lang]}</Text>
                      {e.reviewed ? null : <Pill label={w.gUnreviewed} tone="warning" />}
                    </View>
                    <Text style={styles.body}>{e.definition[lang]}</Text>
                    <Text style={styles.small}>{cats[e.category]}</Text>
                  </Card>
                ))}
              </View>
            );
          }}
        </Body>
      </View>
    </Page>
  );
}
