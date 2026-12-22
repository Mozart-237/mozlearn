import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { mathToPlain, type MathNode } from '../../features/latex/math';
import { makeStyles } from '../../theme/ThemeContext';

// Rendu des formules (react-native uniquement, aucune dépendance) : fractions, racines, scripts, opérateurs avec bornes,
// accents, matrices. Les commandes inconnues restent visibles (texte atténué).

type Ctx = { size: number; color: string; muted: string };
const em = (c: Ctx, k: number) => c.size * k;

function isTall(nodes: MathNode[]): boolean {
  return nodes.some((n) => n.t === 'frac' || n.t === 'matrix' || n.t === 'bigop' || n.t === 'sqrt' || (n.t === 'delim' && isTall(n.x)) || (n.t === 'script' && isTall(n.base)));
}

function Delim({ ch, rows, ctx, tall }: { ch: string; rows: number; ctx: Ctx; tall: boolean }) {
  if (!ch) return <View style={{ width: em(ctx, 0.15) }} />;
  const scale = rows > 1 ? 0.9 * rows + 0.3 : tall ? 1.9 : 1.15;
  if (ch === '|' || ch === '‖') {
    return (
      <View style={{ flexDirection: 'row', alignSelf: 'stretch', marginHorizontal: 2 }}>
        <View style={{ width: 1.4, backgroundColor: ctx.color }} />
        {ch === '‖' ? <View style={{ width: 1.4, backgroundColor: ctx.color, marginStart: 2 }} /> : null}
      </View>
    );
  }
  if (ch === '[' || ch === ']') {
    const start = ch === '[';
    return (
      <View
        style={{
          alignSelf: 'stretch', width: em(ctx, 0.28), marginHorizontal: 1, borderColor: ctx.color, borderTopWidth: 1.4, borderBottomWidth: 1.4,
          ...(start ? { borderStartWidth: 1.4 } : { borderEndWidth: 1.4 }),
        }}
      />
    );
  }
  return (
    <Text style={{ color: ctx.color, fontSize: ctx.size * scale, lineHeight: ctx.size * scale * 1.05, includeFontPadding: false }} accessible={false}>
      {ch}
    </Text>
  );
}

function Node({ n, ctx }: { n: MathNode; ctx: Ctx }) {
  switch (n.t) {
    case 'sym': {
      const gap = n.k === 'rel' ? 0.3 : n.k === 'op' ? 0.2 : n.k === 'punct' ? 0.05 : 0;
      return (
        <Text
          style={{
            color: ctx.color, fontSize: ctx.size, lineHeight: ctx.size * 1.35, fontStyle: n.k === 'var' ? 'italic' : 'normal',
            marginStart: em(ctx, gap), marginEnd: em(ctx, gap + (n.k === 'punct' ? 0.2 : 0)),
          }}
        >
          {n.v}
        </Text>
      );
    }
    case 'text':
      return <Text style={{ color: ctx.color, fontSize: ctx.size, lineHeight: ctx.size * 1.35, fontWeight: n.bold ? '800' : '400' }}>{n.v}</Text>;
    case 'fn':
      return <Text style={{ color: ctx.color, fontSize: ctx.size, lineHeight: ctx.size * 1.35, marginEnd: em(ctx, 0.15) }}>{n.v}</Text>;
    case 'frac': {
      const sub = { ...ctx, size: ctx.size * 0.9 };
      return (
        <View style={{ alignItems: 'center', marginHorizontal: em(ctx, 0.1) }}>
          <View style={{ paddingHorizontal: 3 }}><MathRow nodes={n.n} ctx={sub} /></View>
          <View style={{ alignSelf: 'stretch', height: 1.3, backgroundColor: ctx.color, marginVertical: 1 }} />
          <View style={{ paddingHorizontal: 3 }}><MathRow nodes={n.d} ctx={sub} /></View>
        </View>
      );
    }
    case 'sqrt':
      return (
        <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
          {n.idx ? <View style={{ alignSelf: 'flex-start', marginEnd: -3 }}><MathRow nodes={n.idx} ctx={{ ...ctx, size: ctx.size * 0.6 }} /></View> : null}
          <Text style={{ color: ctx.color, fontSize: ctx.size * 1.25, lineHeight: ctx.size * 1.45, alignSelf: 'flex-end' }}>√</Text>
          <View style={{ borderTopWidth: 1.3, borderTopColor: ctx.color, paddingHorizontal: 2, justifyContent: 'center' }}><MathRow nodes={n.x} ctx={ctx} /></View>
        </View>
      );
    case 'script': {
      const small = { ...ctx, size: ctx.size * 0.7 };
      return (
        <View style={{ flexDirection: 'row' }}>
          <MathRow nodes={n.base} ctx={ctx} />
          <View style={{ alignSelf: 'stretch', justifyContent: n.sup && n.sub ? 'space-between' : n.sup ? 'flex-start' : 'flex-end', marginStart: 1 }}>
            {n.sup ? <View style={{ marginTop: -em(ctx, 0.1) }}><MathRow nodes={n.sup} ctx={small} /></View> : null}
            {n.sub ? <View style={{ marginBottom: -em(ctx, 0.12) }}><MathRow nodes={n.sub} ctx={small} /></View> : null}
          </View>
        </View>
      );
    }
    case 'bigop': {
      const small = { ...ctx, size: ctx.size * 0.7 };
      const sym = (
        <Text style={{ color: ctx.color, fontSize: n.word ? ctx.size : ctx.size * 1.5, lineHeight: (n.word ? ctx.size : ctx.size * 1.5) * 1.25 }}>{n.v}</Text>
      );
      if (n.limits) {
        return (
          <View style={{ alignItems: 'center', marginHorizontal: em(ctx, 0.15) }}>
            {n.upper ? <MathRow nodes={n.upper} ctx={small} /> : null}
            {sym}
            {n.lower ? <MathRow nodes={n.lower} ctx={small} /> : null}
          </View>
        );
      }
      return (
        <View style={{ flexDirection: 'row', marginHorizontal: em(ctx, 0.1) }}>
          {sym}
          <View style={{ justifyContent: 'space-between', marginStart: -em(ctx, 0.15) }}>
            <View style={{ marginStart: em(ctx, 0.25) }}>{n.upper ? <MathRow nodes={n.upper} ctx={small} /> : <View style={{ height: 2 }} />}</View>
            <View>{n.lower ? <MathRow nodes={n.lower} ctx={small} /> : <View style={{ height: 2 }} />}</View>
          </View>
        </View>
      );
    }
    case 'accent': {
      const mark = n.kind === 'vec' ? '→' : n.kind === 'hat' ? '^' : n.kind === 'tilde' ? '~' : n.kind === 'dot' ? '˙' : n.kind === 'ddot' ? '¨' : '';
      return (
        <View style={{ alignItems: 'center' }}>
          {n.kind === 'overline' ? <View style={{ alignSelf: 'stretch', height: 1.3, backgroundColor: ctx.color, marginBottom: 1 }} /> : mark ? (
            <Text style={{ color: ctx.color, fontSize: ctx.size * 0.7, lineHeight: ctx.size * 0.55 }}>{mark}</Text>
          ) : null}
          <MathRow nodes={n.x} ctx={ctx} />
          {n.kind === 'underline' ? <View style={{ alignSelf: 'stretch', height: 1.3, backgroundColor: ctx.color }} /> : null}
        </View>
      );
    }
    case 'matrix': {
      const cols = Math.max(1, ...n.rows.map((r) => r.length));
      const rows = n.rows.length;
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 2 }}>
          <Delim ch={n.left} rows={rows} ctx={ctx} tall={false} />
          <View style={{ flexDirection: 'row' }}>
            {Array.from({ length: cols }, (_, c) => (
              <View key={c} style={{ alignItems: n.align === 'l' ? 'flex-start' : 'center', marginHorizontal: em(ctx, n.align === 'l' && c > 0 ? 0.1 : 0.45) }}>
                {n.rows.map((r, i) => (
                  <View key={i} style={{ paddingVertical: 2, minHeight: ctx.size * 1.5, justifyContent: 'center' }}>
                    <MathRow nodes={r[c] ?? []} ctx={ctx} />
                  </View>
                ))}
              </View>
            ))}
          </View>
          <Delim ch={n.right} rows={rows} ctx={ctx} tall={false} />
        </View>
      );
    }
    case 'delim': {
      const tall = isTall(n.x);
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Delim ch={n.left} rows={1} ctx={ctx} tall={tall} />
          <MathRow nodes={n.x} ctx={ctx} />
          <Delim ch={n.right} rows={1} ctx={ctx} tall={tall} />
        </View>
      );
    }
    case 'box':
      return <View style={{ borderWidth: 1.3, borderColor: ctx.color, padding: 4, borderRadius: 4 }}><MathRow nodes={n.x} ctx={ctx} /></View>;
    case 'space':
      return <View style={{ width: Math.max(0, n.w) * ctx.size }} />;
    case 'br':
      return <View style={{ width: '100%', height: 0 }} />;
    case 'unknown':
      return <Text style={{ color: ctx.muted, fontSize: ctx.size * 0.9, fontStyle: 'italic' }}>{`\\${n.cmd}`}</Text>;
  }
}

function MathRow({ nodes, ctx, wrap = false }: { nodes: MathNode[]; ctx: Ctx; wrap?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: wrap ? 'wrap' : 'nowrap' }}>
      {nodes.map((n, i) => <Node key={i} n={n} ctx={ctx} />)}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  display: { alignSelf: 'stretch', marginVertical: 8 },
  displayInner: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  c: { color: colors.text },
}));

// Formule centrée sur sa propre ligne (défile horizontalement si trop large)
export function DisplayMath({ nodes, size = 19 }: { nodes: MathNode[]; size?: number }) {
  const { styles, colors } = useStyles();
  const ctx: Ctx = { size, color: colors.text, muted: colors.muted };
  return (
    <View style={styles.display} accessible accessibilityRole="text" accessibilityLabel={mathToPlain(nodes)}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.displayInner}>
        <MathRow nodes={nodes} ctx={ctx} />
      </ScrollView>
    </View>
  );
}

// Formule dans une phrase : texte simple si possible, sinon bloc inséré dans le texte
export function isSimpleMath(nodes: MathNode[]): boolean {
  return nodes.every((n) => n.t === 'sym' || n.t === 'text' || n.t === 'fn' || n.t === 'space' || n.t === 'unknown' || (n.t === 'script' && n.base.every((b) => b.t === 'sym' || b.t === 'text') && !isTall([...(n.sup ?? []), ...(n.sub ?? [])]) && [...(n.sup ?? []), ...(n.sub ?? [])].every((x) => x.t === 'sym' || x.t === 'text')));
}

export function InlineMathSpans({ nodes, size, color, muted }: { nodes: MathNode[]; size: number; color: string; muted: string }) {
  const ctx: Ctx = { size, color, muted };
  if (isSimpleMath(nodes)) {
    return (
      <>
        {nodes.map((n, i) => {
          if (n.t === 'sym') return <Text key={i} style={{ fontStyle: n.k === 'var' ? 'italic' : 'normal' }}>{n.k === 'rel' || n.k === 'op' ? ` ${n.v} ` : n.v}</Text>;
          if (n.t === 'unknown') return <Text key={i} style={{ color: muted, fontStyle: 'italic' }}>{`\\${n.cmd}`}</Text>;
          return <Text key={i}>{mathToPlain([n])}{n.t === 'fn' ? ' ' : ''}</Text>;
        })}
      </>
    );
  }
  return (
    <Text accessibilityLabel={mathToPlain(nodes)}>
      {' '}
      <View style={{ transform: [{ translateY: size * 0.35 }] }} accessible={false}>
        <MathRow nodes={nodes} ctx={ctx} wrap />
      </View>
      {' '}
    </Text>
  );
}
