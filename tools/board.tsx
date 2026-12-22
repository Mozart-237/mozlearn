import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { Card, Chip, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { PEN_COLORS, PEN_WIDTHS, addStroke, clearBoard, emptyBoard, eraseAt, pathD, redo, serialize, undo, type Board, type PenColor, type Pt, type Stroke } from '../../features/tools/draw';
import { deleteRow, getBoard, listBoards, saveBoard } from '../../features/tools/repository';
import { Body, Key, Page, fmt, useLoad, useStyles, useUserId } from '../../features/tools/ui';

const useBoardStyles = makeStyles((colors) => ({
  canvas: { height: 340, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, overflow: 'hidden' },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
}));

export default function Whiteboard() {
  const { t, db } = useApp();
  const w = t.wp_c3;
  const { styles, colors } = useStyles();
  const { styles: bs } = useBoardStyles();
  const uid = useUserId();
  const list = useLoad((d, u) => listBoards(d, u));
  const [board, setBoard] = useState<Board>(emptyBoard());
  const [live, setLive] = useState<Stroke | null>(null);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState<PenColor>('ink');
  const [width, setWidth] = useState<number>(4);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState('');
  const ref = useRef({ board, tool, color, width, live: null as Stroke | null });
  ref.current.board = board; ref.current.tool = tool; ref.current.color = color; ref.current.width = width;

  const palette: Record<PenColor, string> = { ink: colors.text, primary: colors.primary, danger: colors.danger, success: colors.success, warning: colors.warning };

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const p: Pt = [e.nativeEvent.locationX, e.nativeEvent.locationY];
      const r = ref.current;
      if (r.tool === 'eraser') { r.board = eraseAt(r.board, p, 12); setBoard(r.board); return; }
      r.live = { id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, color: r.color, width: r.width, pts: [p] };
      setLive(r.live);
    },
    onPanResponderMove: (e) => {
      const p: Pt = [e.nativeEvent.locationX, e.nativeEvent.locationY];
      const r = ref.current;
      if (r.tool === 'eraser') { const nb = eraseAt(r.board, p, 12); if (nb !== r.board) { r.board = nb; setBoard(nb); } return; }
      if (!r.live) return;
      r.live = { ...r.live, pts: [...r.live.pts, p] };
      setLive(r.live);
    },
    onPanResponderRelease: () => {
      const r = ref.current;
      if (r.live) { const nb = addStroke(r.board, r.live); r.board = nb; r.live = null; setBoard(nb); setLive(null); }
    },
    onPanResponderTerminate: () => { ref.current.live = null; setLive(null); },
  }), []);

  const save = async () => {
    if (!db || !uid) return;
    const id = await saveBoard(db, uid, boardId, title.trim(), serialize(board.strokes));
    setBoardId(id); setMsg(w.saved); list.reload();
  };
  const open = async (id: string) => {
    if (!db || !uid) return;
    const b = await getBoard(db, uid, id);
    if (b) { setBoard({ strokes: b.strokes, undone: [] }); setBoardId(b.id); setTitle(b.title); setMsg(''); }
  };
  const fresh = () => { setBoard(emptyBoard()); setBoardId(null); setTitle(''); setMsg(''); };
  const all = live ? [...board.strokes, live] : board.strokes;

  return (
    <Page title={w.boardTitle} subtitle={w.boardIntro}>
      <View style={styles.col}>
        <View style={styles.row}>
          <Chip label={w.boardPen} icon="brush-outline" selected={tool === 'pen'} onPress={() => setTool('pen')} />
          <Chip label={w.boardEraser} icon="backspace-outline" selected={tool === 'eraser'} onPress={() => setTool('eraser')} />
          {PEN_WIDTHS.map((x) => <Key key={x} label={String(x)} a11y={fmt(w.boardWidth, { w: x })} selected={width === x} onPress={() => setWidth(x)} />)}
        </View>
        <View style={styles.row}>
          {PEN_COLORS.map((c) => (
            <View key={c} accessible accessibilityRole="button" accessibilityLabel={(w.boardColors as Record<string, string>)[c]} accessibilityState={{ selected: color === c && tool === 'pen' }}
              onTouchEnd={() => { setColor(c); setTool('pen'); }}
              style={[bs.swatch, { backgroundColor: palette[c], borderColor: color === c && tool === 'pen' ? colors.brand : colors.border }]} />
          ))}
        </View>
        <View style={bs.canvas} {...pan.panHandlers} accessible accessibilityLabel={w.boardCanvas}>
          <Svg width="100%" height="100%">
            {all.map((s) => <Path key={s.id} d={pathD(s.pts)} stroke={palette[s.color as PenColor] ?? colors.text} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
          </Svg>
        </View>
        <View style={styles.row}>
          <Button label={w.boardUndo} icon="arrow-undo-outline" variant="secondary" disabled={!board.strokes.length} onPress={() => setBoard(undo(board))} />
          <Button label={w.boardRedo} icon="arrow-redo-outline" variant="secondary" disabled={!board.undone.length} onPress={() => setBoard(redo(board))} />
          <Button label={w.boardClear} variant="ghost" disabled={!board.strokes.length} onPress={() => setBoard(clearBoard(board))} />
        </View>
        <Input label={w.nameLabel} value={title} onChangeText={setTitle} placeholder={w.boardNameHint} />
        <View style={styles.row}>
          <Button label={w.save} onPress={save} disabled={!uid || !board.strokes.length} />
          <Button label={w.boardNew} variant="secondary" onPress={fresh} />
        </View>
        {msg ? <Text style={styles.small} accessibilityLiveRegion="polite">{msg}</Text> : null}
        <SectionTitle>{w.boardList}</SectionTitle>
        <Body state={list}>
          {(rows) => rows.length === 0 ? <Text style={styles.small}>{w.boardListEmpty}</Text> : (
            <View style={styles.col}>
              {rows.map((r) => (
                <Card key={r.id} onPress={() => open(r.id)} accessibilityLabel={`${w.open} ${r.title || w.boardUntitled}`}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.strong}>{r.title || w.boardUntitled}</Text>
                    <Button label={w.remove} variant="ghost" onPress={async () => { if (db && uid) { await deleteRow(db, uid, 'c3_boards', r.id); if (boardId === r.id) fresh(); list.reload(); } }} />
                  </View>
                </Card>
              ))}
            </View>
          )}
        </Body>
      </View>
    </Page>
  );
}
