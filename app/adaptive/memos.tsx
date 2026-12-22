import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, Pill } from '../../components/ui/Display';
import { StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { validateMemo } from '../../features/adaptive/logic';
import { deleteMemo, listMemos, saveMemo, setMemoPinned } from '../../features/adaptive/repository';
import { Body, Page, useLoad, useStyles } from '../../features/adaptive/ui';

export default function Memos() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const w = t.wp_c2;
  const state = useLoad(async (d, uid) => ({ uid, list: await listMemos(d, uid) }));
  const [form, setForm] = useState<{ id: string | null; title: string; formula: string; note: string } | null>(null);
  const [err, setErr] = useState<'title' | 'formula' | null>(null);
  return (
    <Page title={w.memosTitle} subtitle={w.memosIntro}>
      <Body state={state}>
        {({ uid, list }) => (
          <View style={styles.col}>
            {form ? (
              <Card>
                <Input label={w.fTitle} value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} error={err === 'title' ? w.required : undefined} />
                <Input label={w.fFormula} value={form.formula} multiline onChangeText={(v) => setForm({ ...form, formula: v })} error={err === 'formula' ? w.required : undefined} />
                <Input label={w.fNote} value={form.note} multiline onChangeText={(v) => setForm({ ...form, note: v })} />
                <View style={styles.row}>
                  <Button label={w.save} icon="checkmark-outline" onPress={() => {
                    const e = validateMemo(form); setErr(e);
                    if (e || !db) return;
                    saveMemo(db, uid, form).then(() => { setForm(null); state.reload(); }).catch(() => setErr('title'));
                  }} />
                  <Button label={w.cancel} variant="ghost" onPress={() => { setForm(null); setErr(null); }} />
                </View>
              </Card>
            ) : <Button label={w.memoAdd} icon="add-circle-outline" onPress={() => setForm({ id: null, title: '', formula: '', note: '' })} />}
            {list.length === 0 && !form ? <StateView kind="empty" title={w.memosEmpty} body={w.memosEmptyBody} /> : list.map((m) => (
              <Card key={m.id} accessibilityLabel={m.title}>
                <View style={styles.row}><Text style={styles.strong}>{m.title}</Text>{m.pinned ? <Pill label={w.pin} icon="pin-outline" tone="brand" /> : null}</View>
                <Text style={styles.mono}>{m.formula}</Text>
                {m.note ? <Text style={styles.small}>{m.note}</Text> : null}
                <View style={styles.row}>
                  <Button label={m.pinned ? w.unpin : w.pin} variant="secondary" onPress={() => { if (db) setMemoPinned(db, uid, m.id, !m.pinned).then(state.reload).catch(() => {}); }} />
                  <Button label={w.edit} variant="ghost" onPress={() => setForm({ id: m.id, title: m.title, formula: m.formula, note: m.note ?? '' })} />
                  <Button label={w.remove} variant="ghost" icon="trash-outline" onPress={() => { if (db) deleteMemo(db, uid, m.id).then(state.reload).catch(() => {}); }} />
                </View>
              </Card>
            ))}
          </View>
        )}
      </Body>
    </Page>
  );
}
