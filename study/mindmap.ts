// Cartes mentales simples : validation + mise en page radiale automatique à partir d'un JSON { nodes, links }.
export type MapNode = { id: string; label: string; x?: number; y?: number };
export type MapLink = { from: string; to: string; label?: string };
export type MindMapData = { nodes: MapNode[]; links: MapLink[] };
export type PlacedNode = { id: string; label: string; x: number; y: number; level: number };
export type MindMapLayout = { width: number; height: number; nodes: PlacedNode[]; edges: { from: string; to: string; x1: number; y1: number; x2: number; y2: number; label?: string }[] };

export function validateMindMap(data: unknown): string[] {
  const errors: string[] = [];
  const d = data as MindMapData;
  if (!d || !Array.isArray(d.nodes) || !Array.isArray(d.links)) return ['nodes et links doivent être des tableaux'];
  if (d.nodes.length === 0) errors.push('aucun nœud');
  if (d.nodes.length > 80) errors.push('plus de 80 nœuds');
  const ids = new Set<string>();
  for (const n of d.nodes) {
    if (!n || typeof n.id !== 'string' || !n.id) errors.push('nœud sans id');
    else if (ids.has(n.id)) errors.push(`id de nœud en double : ${n.id}`);
    else ids.add(n.id);
    if (!n || typeof n.label !== 'string' || !n.label.trim()) errors.push(`libellé vide (${n?.id})`);
    else if (n.label.length > 80) errors.push(`libellé trop long (${n.id})`);
  }
  for (const l of d.links) {
    if (!l || !ids.has(l.from) || !ids.has(l.to)) errors.push(`lien vers un nœud inconnu : ${l?.from} → ${l?.to}`);
    else if (l.from === l.to) errors.push(`lien d'un nœud vers lui-même : ${l.from}`);
  }
  return errors;
}

// Coupe un libellé en 1 à 2 lignes d'au plus `max` caractères
export function wrapLabel(label: string, max = 16): string[] {
  const words = label.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > 2) return [lines[0], (lines.slice(1).join(' ').slice(0, max - 1) + '…')];
  return lines;
}

export function layoutMindMap(data: MindMapData, size = { width: 360, height: 360 }): MindMapLayout {
  const nodes = data.nodes;
  if (nodes.length === 0) return { width: size.width, height: size.height, nodes: [], edges: [] };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  for (const l of data.links) {
    if (!byId.has(l.from) || !byId.has(l.to) || l.from === l.to || hasParent.has(l.to)) continue;
    children.set(l.from, [...(children.get(l.from) ?? []), l.to]);
    hasParent.add(l.to);
  }
  const roots = nodes.filter((n) => !hasParent.has(n.id)).map((n) => n.id);
  const root = roots[0] ?? nodes[0].id;
  const level = new Map<string, number>([[root, 0]]);
  const order: string[] = [root];
  for (let k = 0; k < order.length; k += 1) {
    for (const c of children.get(order[k]) ?? []) {
      if (level.has(c)) continue;
      level.set(c, (level.get(order[k]) ?? 0) + 1);
      order.push(c);
    }
  }
  // nœuds orphelins (autres racines ou cycles) rattachés à la racine
  for (const n of nodes) {
    if (!level.has(n.id)) {
      level.set(n.id, 1);
      children.set(root, [...(children.get(root) ?? []), n.id]);
      order.push(n.id);
    }
  }
  const leaves = new Map<string, number>();
  const countLeaves = (id: string, seen: Set<string>): number => {
    if (seen.has(id)) return 1;
    seen.add(id);
    const kids = (children.get(id) ?? []).filter((c) => level.get(c) === (level.get(id) ?? 0) + 1);
    const n = kids.length === 0 ? 1 : kids.reduce((s, c) => s + countLeaves(c, seen), 0);
    leaves.set(id, n);
    return n;
  };
  countLeaves(root, new Set());
  const maxLevel = Math.max(...level.values());
  const cx = size.width / 2;
  const cy = size.height / 2;
  const ring = Math.min(size.width, size.height) / 2 / Math.max(1, maxLevel + 0.6);
  const pos = new Map<string, { x: number; y: number }>([[root, { x: cx, y: cy }]]);
  const place = (id: string, a0: number, a1: number) => {
    const kids = (children.get(id) ?? []).filter((c) => level.get(c) === (level.get(id) ?? 0) + 1 && !pos.has(c));
    const total = kids.reduce((s, c) => s + (leaves.get(c) ?? 1), 0) || 1;
    let a = a0;
    for (const c of kids) {
      const span = ((a1 - a0) * (leaves.get(c) ?? 1)) / total;
      const mid = a + span / 2;
      const r = ring * (level.get(c) ?? 1);
      pos.set(c, { x: cx + r * Math.cos(mid), y: cy + r * Math.sin(mid) });
      place(c, a, a + span);
      a += span;
    }
  };
  place(root, -Math.PI / 2, (3 * Math.PI) / 2);
  const placed: PlacedNode[] = nodes.map((n) => {
    const p = pos.get(n.id) ?? { x: cx, y: cy };
    const x = typeof n.x === 'number' ? n.x : p.x;
    const y = typeof n.y === 'number' ? n.y : p.y;
    return { id: n.id, label: n.label, x, y, level: level.get(n.id) ?? 0 };
  });
  const at = new Map(placed.map((p) => [p.id, p]));
  const edges = data.links
    .filter((l) => at.has(l.from) && at.has(l.to) && l.from !== l.to)
    .map((l) => ({ from: l.from, to: l.to, x1: at.get(l.from)!.x, y1: at.get(l.from)!.y, x2: at.get(l.to)!.x, y2: at.get(l.to)!.y, ...(l.label ? { label: l.label } : {}) }));
  return { width: size.width, height: size.height, nodes: placed, edges };
}
