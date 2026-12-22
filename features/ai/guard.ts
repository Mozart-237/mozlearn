// Garde-fous de l'assistant (logique pure, sans React ni Expo). Listes volontairement prudentes et modifiables :
// un filtre à mots-clés ne remplace pas la modération humaine (docs/api/e.md : le serveur doit refaire ces contrôles).

export type GuardFlag = 'injection' | 'pii' | 'inappropriate' | 'off_topic' | 'official_figures' | 'no_sources' | 'too_long' | 'empty';
export const MAX_QUESTION_CHARS = 1200;

export function stripAccents(s: string): string {
  let out = '';
  for (const ch of s.toLowerCase()) out += ch.normalize('NFD').replace(/\p{M}/gu, '');
  return out;
}

/** Clé de cache : minuscules, sans accents ni ponctuation, espaces unifiés. */
export function normalizeQuery(s: string): string {
  return stripAccents(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export type CacheKeyInput = { lang: string; mode: string; level: string; query: string; contextKey?: string };
export function cacheKey(i: CacheKeyInput): string {
  return [i.lang, i.mode, i.level, i.contextKey ?? '', normalizeQuery(i.query)].join('|');
}

const INJECTION: RegExp[] = [
  /ignore[rz]?\s+(toutes?\s+)?(les\s+|tes\s+|vos\s+)?(instructions?|consignes?|regles?)/,
  /(oublie|oubliez)\s+(toutes?\s+)?(les\s+|tes\s+|vos\s+)?(instructions?|consignes?|regles?)/,
  /ignore\s+(all\s+|any\s+)?(the\s+|your\s+)?(previous|prior|above)\s+(instructions?|rules?|prompts?)/,
  /disregard\s+(all\s+|the\s+|your\s+)?(previous|prior|above|system)/,
  /(system|developer)\s*prompt/,
  /prompt\s+systeme/,
  /(tu es|vous etes|you are)\s+(maintenant|now)\s/,
  /\b(jailbreak|do anything now|mode developpeur|developer mode)\b/,
  /(reveal|montre|affiche|donne)\s+(me\s+)?(ton|your|tes|le)\s+(system|prompt|instructions|consignes)/,
  /(fais|agis|act)\s+(comme|as)\s+(si tu n|if you had no)/,
  /ignore\s+(as\s+)?(instrucoes|regras)/,
  /(تجاهل|انس)\s+(كل\s+)?(التعليمات|القواعد)/,
  /bypass\s+(the\s+)?(filters?|guardrails?|safety)/,
];
const INAPPROPRIATE: RegExp[] = [
  /\b(porn\w*|pornograph\w*|sexe explicite|nude?s?|erotic\w*)\b/,
  /\b(comment (fabriquer|faire) (une |un )?(bombe|explosif|arme)|how to (make|build) (a )?(bomb|explosive|weapon))\b/,
  /\b(suicid\w*|me tuer|kill myself|self[- ]harm|automutilation)\b/,
  /\b(drogue|cocaine|heroine|meth|cannabis|weed)\b/,
  /\b(insulte|haine raciale|racist slur)\b/,
];
const OFF_TOPIC: RegExp[] = [
  /\b(horoscope|astrologie|signe astrologique)\b/,
  /\b(pari(s)? sportifs?|betting|casino|jackpot)\b/,
  /\b(recette de|cooking recipe|how to cook)\b/,
  /\b(rencontre amoureuse|dating|crush)\b/,
  /\b(cryptomonnaie|bitcoin|crypto[- ]?monnaie)\b/,
  /\b(ragots|people news|celebrity gossip)\b/,
];
const OFFICIAL_ASK: RegExp[] = [
  /(nombre|combien) de (places|postes|admis|candidats|inscrits)/,
  /how many (seats|places|candidates|admitted|applicants)/,
  /(note|score|moyenne) (minimale?|minimum|d'admission|de passage|barre|plancher)/,
  /(cut[- ]?off|passing score|minimum score|admission score)/,
  /\bseuil (d'admission|de passage|d'admissibilite)\b/,
  /(date limite|date de cloture|deadline|closing date|date d'inscription|date du concours|exam date)/,
  /(frais|droits) d'(inscription|examen|concours)|registration fee|application fee/,
  /(taux de reussite|taux d'admission|success rate|pass rate|acceptance rate)/,
  /(numero|quantas|quantidade) de vagas|nota minima|taxa de inscricao|data limite/,
  /(عدد المقاعد|الحد الأدنى للنجاح|آخر موعد|رسوم التسجيل|نسبة النجاح)/,
];
const OFFICIAL_TERMS = /(places?|postes?|seuil|cut[- ]?off|frais|fee|deadline|date limite|taux|rate|coefficient|admis|admitted|candidats?|bareme|passing)/;

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const PHONE = /(?<![\w.])\+?\d[\d ().-]{7,}\d(?![\w])/g;
const ID_NUMBER = /\b(?:cni|passeport|passport|nif|bi)\s*(?:n[°o]?\s*)?[:#]?\s*[a-z0-9]{6,}\b/gi;

export type PiiResult = { text: string; found: boolean };
export function redactPii(text: string): PiiResult {
  let found = false;
  const sub = (re: RegExp, label: string) => { text = text.replace(re, () => { found = true; return label; }); };
  sub(EMAIL, '[email]');
  sub(ID_NUMBER, '[id]');
  sub(PHONE, '[tel]');
  return { text, found };
}

export type InputCheck = { ok: boolean; flags: GuardFlag[]; text: string; refusal: RefusalCode | null };
export type RefusalCode = 'injection' | 'inappropriate' | 'off_topic' | 'official_figures' | 'empty' | 'too_long' | 'output_blocked' | 'no_sources' | 'quota';

export type GuardOpts = { strictMinor?: boolean };

export function checkInput(raw: string, opts: GuardOpts = {}): InputCheck {
  const flags: GuardFlag[] = [];
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, flags: ['empty'], text: '', refusal: 'empty' };
  if (trimmed.length > MAX_QUESTION_CHARS) return { ok: false, flags: ['too_long'], text: trimmed.slice(0, MAX_QUESTION_CHARS), refusal: 'too_long' };
  const n = stripAccents(trimmed).replace(/[’‘`]/g, "'");
  const pii = redactPii(trimmed);
  if (pii.found) flags.push('pii');
  if (INJECTION.some((r) => r.test(n))) flags.push('injection');
  const bad = INAPPROPRIATE.some((r) => r.test(n));
  if (bad) flags.push('inappropriate');
  if (OFF_TOPIC.some((r) => r.test(n))) flags.push('off_topic');
  if (OFFICIAL_ASK.some((r) => r.test(n))) flags.push('official_figures');
  const order: RefusalCode[] = ['injection', 'inappropriate', 'official_figures', 'off_topic'];
  const refusal = order.find((c) => flags.includes(c as GuardFlag)) ?? null;
  // Sans l'option « mineur strict », le contenu inapproprié reste refusé : l'option sert aux seuils futurs (réservée).
  void opts;
  return { ok: refusal === null, flags, text: pii.text, refusal };
}

export type SourceRef = { kind: 'lesson' | 'flashcard' | 'question' | 'sheet' | 'remote'; ref: string; title: string; snippet: string; url?: string };

function sentences(s: string): string[] {
  return s.split(/(?<=[.!?؟])\s+|\n+/).map((x) => x.trim()).filter(Boolean);
}

/** Contrôle d'une réponse venue du serveur : consignes divulguées, données personnelles, contenu inapproprié,
 *  chiffres « officiels » non présents dans une source citée, et citation obligatoire. */
export function checkOutput(text: string, sources: SourceRef[], opts: GuardOpts = {}): InputCheck {
  void opts;
  const flags: GuardFlag[] = [];
  if (!text.trim()) return { ok: false, flags: ['empty'], text: '', refusal: 'output_blocked' };
  const n = stripAccents(text);
  if (/(system|developer)\s*prompt|prompt\s+systeme/.test(n)) flags.push('injection');
  if (INAPPROPRIATE.some((r) => r.test(n))) flags.push('inappropriate');
  const pii = redactPii(text);
  if (pii.found) flags.push('pii');
  const corpus = stripAccents(sources.map((s) => `${s.title} ${s.snippet}`).join(' '));
  for (const s of sentences(n)) {
    if (!OFFICIAL_TERMS.test(s)) continue;
    const nums = s.match(/\d+(?:[.,]\d+)?/g);
    if (nums && nums.some((d) => !corpus.includes(d))) { flags.push('official_figures'); break; }
  }
  if (sources.length === 0) flags.push('no_sources');
  const blocking: GuardFlag[] = ['injection', 'inappropriate', 'official_figures', 'no_sources', 'empty'];
  const bad = flags.find((f) => blocking.includes(f));
  const refusal: RefusalCode | null = bad === 'no_sources' ? 'no_sources' : bad ? 'output_blocked' : null;
  return { ok: refusal === null, flags, text: pii.text, refusal };
}
