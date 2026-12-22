// Lot c3 : éditeur d'équations — gabarits de saisie assistée produisant du LaTeX lu par features/latex (lot c1).
export type Template = { id: string; label: string; latex: string; group: 'basic' | 'calculus' | 'greek' | 'relations' | 'structures' };

// `¦` marque la position du curseur après insertion (retirée du texte inséré).
export const TEMPLATES: Template[] = [
  { id: 'frac', label: 'a/b', latex: '\\frac{¦}{}', group: 'basic' },
  { id: 'sqrt', label: '√', latex: '\\sqrt{¦}', group: 'basic' },
  { id: 'nroot', label: 'ⁿ√', latex: '\\sqrt[n]{¦}', group: 'basic' },
  { id: 'pow', label: 'xⁿ', latex: '^{¦}', group: 'basic' },
  { id: 'sub', label: 'xₙ', latex: '_{¦}', group: 'basic' },
  { id: 'paren', label: '( )', latex: '\\left(¦\\right)', group: 'basic' },
  { id: 'abs', label: '| |', latex: '\\left|¦\\right|', group: 'basic' },
  { id: 'pm', label: '±', latex: '\\pm ', group: 'basic' },
  { id: 'times', label: '×', latex: '\\times ', group: 'basic' },
  { id: 'cdot', label: '·', latex: '\\cdot ', group: 'basic' },
  { id: 'sum', label: 'Σ', latex: '\\sum_{i=1}^{n} ¦', group: 'calculus' },
  { id: 'prod', label: 'Π', latex: '\\prod_{i=1}^{n} ¦', group: 'calculus' },
  { id: 'int', label: '∫', latex: '\\int_{a}^{b} ¦ \\,dx', group: 'calculus' },
  { id: 'lim', label: 'lim', latex: '\\lim_{x \\to \\infty} ¦', group: 'calculus' },
  { id: 'inf', label: '∞', latex: '\\infty ', group: 'calculus' },
  { id: 'sin', label: 'sin', latex: '\\sin(¦)', group: 'calculus' },
  { id: 'ln', label: 'ln', latex: '\\ln(¦)', group: 'calculus' },
  { id: 'alpha', label: 'α', latex: '\\alpha ', group: 'greek' },
  { id: 'beta', label: 'β', latex: '\\beta ', group: 'greek' },
  { id: 'gamma', label: 'γ', latex: '\\gamma ', group: 'greek' },
  { id: 'delta', label: 'Δ', latex: '\\Delta ', group: 'greek' },
  { id: 'theta', label: 'θ', latex: '\\theta ', group: 'greek' },
  { id: 'lambda', label: 'λ', latex: '\\lambda ', group: 'greek' },
  { id: 'mu', label: 'μ', latex: '\\mu ', group: 'greek' },
  { id: 'pi', label: 'π', latex: '\\pi ', group: 'greek' },
  { id: 'sigma', label: 'σ', latex: '\\sigma ', group: 'greek' },
  { id: 'omega', label: 'Ω', latex: '\\Omega ', group: 'greek' },
  { id: 'leq', label: '≤', latex: '\\leq ', group: 'relations' },
  { id: 'geq', label: '≥', latex: '\\geq ', group: 'relations' },
  { id: 'neq', label: '≠', latex: '\\neq ', group: 'relations' },
  { id: 'approx', label: '≈', latex: '\\approx ', group: 'relations' },
  { id: 'rightarrow', label: '→', latex: '\\rightarrow ', group: 'relations' },
  { id: 'in', label: '∈', latex: '\\in ', group: 'relations' },
  { id: 'vec', label: 'v⃗', latex: '\\vec{¦}', group: 'structures' },
  { id: 'bar', label: 'x̄', latex: '\\overline{¦}', group: 'structures' },
  { id: 'hat', label: 'x̂', latex: '\\hat{¦}', group: 'structures' },
  { id: 'matrix2', label: '[ ]', latex: '\\begin{pmatrix} ¦ & \\\\ & \\end{pmatrix}', group: 'structures' },
  { id: 'cases', label: '{', latex: '\\begin{cases} ¦ & \\text{si } \\\\ & \\text{sinon} \\end{cases}', group: 'structures' },
];
export const TEMPLATE_GROUPS = ['basic', 'calculus', 'greek', 'relations', 'structures'] as const;

export type Edit = { text: string; cursor: number };

/** Insère un gabarit à la sélection [start, end] ; place le curseur sur `¦` (ou à la fin de l'insertion). */
export function insertTemplate(text: string, sel: { start: number; end: number }, latex: string): Edit {
  const start = Math.max(0, Math.min(sel.start, text.length));
  const end = Math.max(start, Math.min(sel.end, text.length));
  const selected = text.slice(start, end);
  const bar = latex.indexOf('¦');
  // si du texte est sélectionné, il remplace le premier `¦` (ex. \frac{sélection}{})
  let ins = bar >= 0 ? latex.slice(0, bar) + selected + latex.slice(bar + 1) : latex;
  let cursorInIns = bar >= 0 ? bar + selected.length : ins.length;
  if (bar < 0 && selected) { ins = latex; cursorInIns = ins.length; }
  return { text: text.slice(0, start) + ins + text.slice(end), cursor: start + cursorInIns };
}

/** Équilibre des accolades / \left \right / begin-end : renvoie des problèmes lisibles par code. */
export type BalanceIssue = 'braces' | 'left_right' | 'environments';
export function checkBalance(src: string): BalanceIssue[] {
  const issues: BalanceIssue[] = [];
  let depth = 0, bad = false;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (c === '\\') { i += 1; continue; }
    if (c === '{') depth += 1;
    else if (c === '}') { depth -= 1; if (depth < 0) bad = true; }
  }
  if (bad || depth !== 0) issues.push('braces');
  const count = (re: RegExp) => (src.match(re) ?? []).length;
  if (count(/\\left(?![a-zA-Z])/g) !== count(/\\right(?![a-zA-Z])/g)) issues.push('left_right');
  if (count(/\\begin\{/g) !== count(/\\end\{/g)) issues.push('environments');
  return issues;
}
