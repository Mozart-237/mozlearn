// Lot b2 : gestionnaire d'enregistrements générique (liste + formulaire + édition + suppression), hors-ligne.
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { spacing } from '../../theme/tokens';
import { Body, Choice, useLoad, useStyles } from './ui';
import { deleteRow, listRows, saveRow, type Fields, type Row } from './store';
import { isoDate, parseAmount } from './logic';
import { parseTime } from '../logistics/logic';

export type FieldDef = {
  key: string; label: string; type?: 'text' | 'multiline' | 'date' | 'number' | 'int' | 'time' | 'choice'; required?: boolean;
  options?: readonly string[]; labels?: Record<string, string>;
};
export type RecordConfig = {
  table: string; order?: string; where?: string; params?: (string | number)[];
  fields: FieldDef[]; defaults?: Fields;
  title: (r: Row) => string; subtitle?: (r: Row) => string; pill?: (r: Row) => { label: string; tone?: 'primary' | 'success' | 'warning' | 'danger' } | null;
  emptyTitle: string; emptyBody?: string; addLabel: string; formTitle: string;
  header?: (rows: Row[], uid: string, reload: () => void) => React.ReactNode;
  validate?: (out: Fields) => string | null;
  rowExtra?: (r: Row, reload: () => void, uid: string) => React.ReactNode;
  extraSave?: (vals: Fields) => Fields;
};

type Vals = Record<string, string>;
const toStr = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export function RecordManager({ cfg }: { cfg: RecordConfig }) {
  const { styles } = useStyles();
  const { db, t } = useApp();
  const w = t.wp_b2;
  const state = useLoad((d, uid) => listRows(d, cfg.table, uid, cfg.order ?? 'created_at DESC', cfg.where ?? '', cfg.params ?? []).then((rows) => ({ uid, rows })), [cfg.table, cfg.where, JSON.stringify(cfg.params ?? [])]);
  const blank = (): Vals => Object.fromEntries(cfg.fields.map((f) => [f.key, toStr(cfg.defaults?.[f.key])]));
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [vals, setVals] = useState<Vals>(blank());
  const [errs, setErrs] = useState<Record<string, string>>({});

  const startEdit = (r: Row) => { setEditId(r.id); setVals(Object.fromEntries(cfg.fields.map((f) => [f.key, toStr(r[f.key])]))); setErrs({}); setOpen(true); };
  const close = () => { setOpen(false); setEditId(null); setVals(blank()); setErrs({}); };

  const submit = async (uid: string) => {
    const e: Record<string, string> = {};
    const out: Fields = {};
    for (const f of cfg.fields) {
      const raw = (vals[f.key] ?? '').trim();
      if (!raw) { if (f.required) e[f.key] = w.fieldRequired; out[f.key] = null; continue; }
      if (f.type === 'date') { if (!isoDate(raw)) e[f.key] = w.fieldDate; out[f.key] = raw; }
      else if (f.type === 'time') { if (parseTime(raw) === null) e[f.key] = w.fieldTime; out[f.key] = raw; }
      else if (f.type === 'number') { const n = parseAmount(raw); if (n === null) e[f.key] = w.fieldNumber; out[f.key] = n; }
      else if (f.type === 'int') { const n = Number(raw); if (!Number.isInteger(n) || n < 0) e[f.key] = w.fieldNumber; out[f.key] = n; }
      else out[f.key] = raw;
    }
    const extra = Object.keys(e).length ? null : cfg.validate?.(out) ?? null;
    if (extra) e._ = extra;
    setErrs(e);
    if (Object.keys(e).length || !db) return;
    try {
      await saveRow(db, cfg.table, uid, cfg.extraSave ? cfg.extraSave(out) : out, editId);
      close(); state.reload();
    } catch { setErrs({ _: w.error }); }
  };

  return (
    <Body state={state}>
      {({ uid, rows }) => (
        <View style={styles.col}>
          {cfg.header?.(rows, uid, state.reload)}
          {!open && <Button label={cfg.addLabel} icon="add-circle-outline" onPress={() => { setVals(blank()); setOpen(true); }} />}
          {open && (
            <Card>
              <SectionTitle>{cfg.formTitle}</SectionTitle>
              {cfg.fields.map((f) => f.type === 'choice' ? (
                <Choice key={f.key} label={f.label} value={vals[f.key]} options={f.options ?? []} labels={f.labels ?? {}} onChange={(v) => setVals({ ...vals, [f.key]: v })} />
              ) : (
                <Input key={f.key} label={f.label + (f.type === 'date' ? ' (AAAA-MM-JJ)' : f.type === 'time' ? ' (HH:MM)' : '')} value={vals[f.key]} multiline={f.type === 'multiline'} error={errs[f.key]}
                  onChangeText={(v) => setVals({ ...vals, [f.key]: v })} autoCapitalize={f.type === 'text' || f.type === 'multiline' ? 'sentences' : 'none'}
                  keyboardType={f.type === 'number' || f.type === 'int' ? 'decimal-pad' : f.type === 'date' || f.type === 'time' ? 'numbers-and-punctuation' : 'default'} />
              ))}
              {errs._ ? <Text style={styles.warn}>{errs._}</Text> : null}
              <View style={styles.col}>
                <Button label={w.save} icon="checkmark" onPress={() => submit(uid)} />
                <Button label={w.cancel} variant="secondary" onPress={close} />
                {editId ? <Button label={w.remove} variant="danger" icon="trash-outline" onPress={() => { if (db) deleteRow(db, cfg.table, uid, editId).then(() => { close(); state.reload(); }).catch(() => setErrs({ _: w.error })); }} /> : null}
              </View>
            </Card>
          )}
          {rows.length === 0 && !open ? <StateView kind="empty" title={cfg.emptyTitle} body={cfg.emptyBody} /> : rows.map((r, i) => {
            const p = cfg.pill?.(r);
            return (
              <View key={r.id} style={{ gap: spacing.xs }}>
                <ListItem index={i} title={cfg.title(r)} subtitle={cfg.subtitle?.(r)} icon="create-outline" onPress={() => startEdit(r)} right={p ? <Pill label={p.label} tone={p.tone} /> : undefined} />
                {cfg.rowExtra?.(r, state.reload, uid)}
              </View>
            );
          })}
        </View>
      )}
    </Body>
  );
}

export const dash = (v: unknown, nc: string) => (v === null || v === undefined || v === '' ? nc : String(v));
