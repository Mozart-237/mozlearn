import React, { useMemo, useState } from 'react';
import { Text, View, ScrollView } from 'react-native';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { parseMath } from '../../features/latex/math';
import { DisplayMath } from '../../components/latex/MathRender';
import { TEMPLATES, TEMPLATE_GROUPS, checkBalance, insertTemplate } from '../../features/tools/latexBuilder';
import { deleteRow, listEquations, saveEquation } from '../../features/tools/repository';
import { Body, Key, Page, fmt, useLoad, useStyles, useUserId } from '../../features/tools/ui';

export default function EquationEditor() {
  const { t, db } = useApp();
  const w = t.wp_c3;
  const { styles } = useStyles();
  const uid = useUserId();
  const state = useLoad((d, u) => listEquations(d, u));
  const [src, setSrc] = useState('');
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState('');
  const res = useMemo(() => (src.trim() ? parseMath(src) : null), [src]);
  const issues = useMemo(() => checkBalance(src), [src]);

  const insert = (latex: string) => {
    const r = insertTemplate(src, sel, latex);
    setSrc(r.text); setSel({ start: r.cursor, end: r.cursor });
  };
  const save = async () => {
    if (!db || !uid || !src.trim()) return;
    await saveEquation(db, uid, null, title.trim(), src);
    setMsg(w.saved); setTitle(''); state.reload();
  };

  return (
    <Page title={w.eqTitle} subtitle={w.eqIntro}>
      <View style={styles.col}>
        <Card accessibilityLabel={w.eqPreview}>
          <Text style={styles.label}>{w.eqPreview}</Text>
          {res && res.nodes.length ? <DisplayMath nodes={res.nodes} /> : <Text style={styles.small}>{w.eqPreviewEmpty}</Text>}
          {res && res.unsupported.length ? <Text style={styles.errText}>{fmt(w.eqUnsupported, { list: res.unsupported.join(', ') })}</Text> : null}
          {issues.map((i) => <Text key={i} style={styles.errText}>{(w.eqBal as Record<string, string>)[i]}</Text>)}
        </Card>
        <Input label={w.eqInput} value={src} onChangeText={(v) => { setSrc(v); setMsg(''); }} multiline autoCapitalize="none" autoCorrect={false}
          selection={sel} onSelectionChange={(e) => setSel(e.nativeEvent.selection)} accessibilityLabel={w.eqInput} style={{ fontFamily: 'monospace', minHeight: 72 }} />
        {TEMPLATE_GROUPS.map((g) => (
          <View key={g} style={styles.col}>
            <Text style={styles.label}>{(w.eqGroups as Record<string, string>)[g]}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {TEMPLATES.filter((x) => x.group === g).map((x) => <Key key={x.id} label={x.label} a11y={`${w.eqInsert} ${x.label}`} onPress={() => insert(x.latex)} />)}
            </ScrollView>
          </View>
        ))}
        <Text style={styles.small}>{w.eqShareNote}</Text>
        <Input label={w.nameLabel} value={title} onChangeText={setTitle} />
        <Button label={w.eqSaveTitle} onPress={save} disabled={!src.trim() || !uid} fullWidth />
        {msg ? <Text style={styles.small} accessibilityLiveRegion="polite">{msg}</Text> : null}
        <SectionTitle>{w.eqSavedList}</SectionTitle>
        <Body state={state}>
          {(list) => list.length === 0 ? <Text style={styles.small}>{w.eqSavedEmpty}</Text> : (
            <View style={styles.col}>
              {list.map((e) => (
                <Card key={e.id} onPress={() => setSrc(e.latex)} accessibilityLabel={e.title || e.latex}>
                  {e.title ? <Text style={styles.strong}>{e.title}</Text> : null}
                  <Text style={styles.mono}>{e.latex}</Text>
                  <Button label={w.remove} variant="ghost" onPress={async () => { if (db && uid) { await deleteRow(db, uid, 'c3_equations', e.id); state.reload(); } }} />
                </Card>
              ))}
            </View>
          )}
        </Body>
      </View>
    </Page>
  );
}
