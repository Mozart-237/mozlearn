// Tables de symboles du lecteur LaTeX léger (aucune dépendance).

export type SymKind = 'var' | 'num' | 'op' | 'rel' | 'ord' | 'punct' | 'open' | 'close';

export const GREEK: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ',
  vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ',
  varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
};

export const RELATIONS: Record<string, string> = {
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', sim: '∼', simeq: '≃', equiv: '≡', cong: '≅',
  in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇', subsetneq: '⊊', nsubseteq: '⊈',
  to: '→', rightarrow: '→', leftarrow: '←', gets: '←', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
  leftrightarrow: '↔', mapsto: '↦', implies: '⟹', iff: '⟺', longrightarrow: '⟶', longleftarrow: '⟵', uparrow: '↑', downarrow: '↓',
  ll: '≪', gg: '≫', propto: '∝', perp: '⟂', parallel: '∥', mid: '∣', vdash: '⊢', models: '⊨', colon: ':',
};

export const BINARY: Record<string, string> = {
  pm: '±', mp: '∓', times: '×', cdot: '·', div: '÷', cup: '∪', cap: '∩', setminus: '∖', oplus: '⊕', otimes: '⊗',
  circ: '∘', bullet: '•', star: '⋆', wedge: '∧', land: '∧', vee: '∨', lor: '∨', ast: '∗',
};

export const ORDINARY: Record<string, string> = {
  infty: '∞', emptyset: '∅', varnothing: '∅', forall: '∀', exists: '∃', nexists: '∄', neg: '¬', lnot: '¬',
  partial: '∂', nabla: '∇', hbar: 'ħ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', aleph: 'ℵ', prime: '′', angle: '∠',
  triangle: '△', degree: '°', cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱', therefore: '∴',
  because: '∵', square: '□', Box: '□', checkmark: '✓', top: '⊤', bot: '⊥',
};

export const DELIMS: Record<string, string> = {
  '(': '(', ')': ')', '[': '[', ']': ']', '|': '|', '/': '/', '.': '',
  '{': '{', '}': '}', lbrace: '{', rbrace: '}', langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋',
  lceil: '⌈', rceil: '⌉', lvert: '|', rvert: '|', lVert: '‖', rVert: '‖', '\\': '\\', '|2': '‖',
};

export const FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'coth', 'ln', 'log',
  'lg', 'exp', 'det', 'dim', 'ker', 'deg', 'gcd', 'lcm', 'arg', 'Pr', 'hom', 'Var', 'Cov', 'rank', 'tr', 'Card', 'card',
]);
export const LIMIT_WORDS = new Set(['lim', 'limsup', 'liminf', 'max', 'min', 'sup', 'inf']);
export const BIG_OPS: Record<string, { v: string; limits: boolean }> = {
  sum: { v: '∑', limits: true }, prod: { v: '∏', limits: true }, coprod: { v: '∐', limits: true },
  bigcup: { v: '⋃', limits: true }, bigcap: { v: '⋂', limits: true }, bigoplus: { v: '⨁', limits: true },
  int: { v: '∫', limits: false }, iint: { v: '∬', limits: false }, iiint: { v: '∭', limits: false }, oint: { v: '∮', limits: false },
};

export const SPACES: Record<string, number> = { ',': 0.17, ':': 0.22, ';': 0.28, '!': 0, ' ': 0.3, quad: 1, qquad: 2, enspace: 0.5, thinspace: 0.17 };

export const ACCENTS = new Set(['vec', 'overrightarrow', 'overline', 'bar', 'hat', 'widehat', 'tilde', 'widetilde', 'dot', 'ddot', 'underline']);

export const BLACKBOARD: Record<string, string> = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ', H: 'ℍ', K: '𝕂', E: '𝔼', F: '𝔽', S: '𝕊', 1: '𝟙' };

export const MATRIX_ENVS: Record<string, { left: string; right: string; align: 'c' | 'l' }> = {
  matrix: { left: '', right: '', align: 'c' }, pmatrix: { left: '(', right: ')', align: 'c' },
  bmatrix: { left: '[', right: ']', align: 'c' }, Bmatrix: { left: '{', right: '}', align: 'c' },
  vmatrix: { left: '|', right: '|', align: 'c' }, Vmatrix: { left: '‖', right: '‖', align: 'c' },
  smallmatrix: { left: '', right: '', align: 'c' }, array: { left: '', right: '', align: 'c' },
  cases: { left: '{', right: '', align: 'l' }, aligned: { left: '', right: '', align: 'l' },
  align: { left: '', right: '', align: 'l' }, split: { left: '', right: '', align: 'l' },
  gather: { left: '', right: '', align: 'c' }, eqnarray: { left: '', right: '', align: 'l' },
};

// Commandes mathématiques structurelles gérées par le parseur de formules
export const MATH_STRUCTURAL = new Set([
  'frac', 'dfrac', 'tfrac', 'binom', 'dbinom', 'sqrt', 'left', 'right', 'begin', 'end', 'text', 'textbf', 'mathrm', 'mathbf', 'mathit',
  'mathbb', 'mathcal', 'mathfrak', 'mathscr', 'mathsf', 'mathtt', 'operatorname', 'boldsymbol', 'bm', 'boxed', 'substack',
  'displaystyle', 'textstyle', 'scriptstyle', 'limits', 'nolimits', 'label', 'tag', 'nonumber', 'notag', 'pmod', 'bmod', 'mod',
  'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'mathop', 'mbox', 'hspace', 'phantom', 'vphantom', 'qedhere',
]);

export function isMathCommand(name: string): boolean {
  return (
    name in GREEK || name in RELATIONS || name in BINARY || name in ORDINARY || name in BIG_OPS || name in SPACES ||
    name in DELIMS || FUNCTIONS.has(name) || LIMIT_WORDS.has(name) || ACCENTS.has(name) || MATH_STRUCTURAL.has(name)
  );
}

// Commandes de texte ignorées sans effet visible : nombre/type d'arguments à consommer (g = {…}, o = […])
export const TEXT_IGNORED: Record<string, string> = {
  documentclass: 'og', usepackage: 'og', title: 'g', author: 'g', date: 'g', maketitle: '', tableofcontents: '',
  newcommand: 'gog', renewcommand: 'gog', providecommand: 'gog', newtheorem: 'gog', theoremstyle: 'g', setlength: 'gg',
  pagestyle: 'g', thispagestyle: 'g', setcounter: 'gg', label: 'g', index: 'g', vspace: 'g', hspace: 'g', noindent: '',
  indent: '', smallskip: '', medskip: '', bigskip: '', centering: '', raggedright: '', clearpage: '', newpage: '', pagebreak: 'o',
  hfill: '', vfill: '', large: '', Large: '', LARGE: '', small: '', footnotesize: '', normalsize: '', tiny: '', huge: '', Huge: '',
  color: 'g', allowdisplaybreaks: '', hline: '', linebreak: 'o', nopagebreak: 'o', bibliographystyle: 'g', bibliography: 'g',
  graphicspath: 'g', geometry: 'g', hypersetup: 'g', sloppy: '', fussy: '', ensuremath: '',
};
export const TEXT_ENVIRONMENTS_BOX = [
  'theorem', 'definition', 'proof', 'example', 'exemple', 'remark', 'remarque', 'property', 'propriete', 'lemma', 'lemme',
  'proposition', 'corollary', 'corollaire', 'exercise', 'exercice', 'methode', 'attention', 'rappel', 'theoreme',
  'demonstration', 'notation', 'conjecture', 'note',
] as const;
export const MATH_DISPLAY_ENVS = ['equation', 'equation*', 'displaymath', 'math', 'align', 'align*', 'gather', 'gather*', 'eqnarray', 'eqnarray*', 'multline', 'multline*', 'flalign', 'flalign*'];
export const PASSTHROUGH_ENVS = ['center', 'flushleft', 'flushright', 'quote', 'quotation', 'minipage', 'figure', 'figure*', 'document', 'small', 'footnotesize', 'large', 'abstract', 'sloppypar', 'titlepage'];
