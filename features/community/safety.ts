// Sécurité des échanges (logique pure, sans React ni Expo). Un filtre local ne remplace pas la modération humaine :
// le serveur doit refaire ces contrôles (docs/api/g1.md). Par défaut, le plus protecteur.
import { stripAccents } from '../ai/guard';
import { checkNickname } from '../identity/account';

export const RULES_VERSION = 1;
export const MAX_BODY = 1000;
export const MAX_TITLE = 120;

export type ContentFlag = 'insult' | 'phone' | 'email' | 'link' | 'handle' | 'scam' | 'meet' | 'shouting' | 'repeat' | 'empty' | 'long';
/** Bloquants : le texte n'est jamais enregistré pour envoi. Doux : le texte est mis « à relire » avant envoi. */
export const HARD_FLAGS: ContentFlag[] = ['insult', 'phone', 'email', 'link', 'handle', 'scam', 'empty', 'long'];

const INSULTS = [
  'connard', 'connasse', 'salaud', 'salope', 'pute', 'merde', 'enculé', 'enfoiré', 'imbécile', 'abruti', 'débile', 'ordure', 'nul à chier',
  'idiot', 'stupid', 'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'moron', 'dumb',
  'idiota', 'burro', 'merda', 'porra', 'puta', 'filho da puta',
  'غبي', 'حمار', 'كلب', 'قذر', 'احمق', 'أحمق',
].map((w) => stripAccents(w));
const SCAM = [
  /pay(er)?\s+(pour|afin de)\s+(reussir|passer|etre admis|avoir)/, /(reussite|admission)\s+garantie/, /garantie?\s+(d.?admission|de reussite|100)/,
  /(sujets?|epreuves?)\s+(du concours\s+)?(fuites?|voles?|a vendre)/, /fuite\s+des\s+sujets/, /acheter?\s+(le |les )?(sujets?|resultats?|places?)/,
  /(corruption|pot[- ]de[- ]vin|piston)\s+(pour|concours)/, /pay\s+(to|and)\s+(pass|win|get in)/, /guaranteed\s+(admission|pass)/,
  /(leaked|stolen)\s+(exam|papers?|questions)/, /buy\s+(the\s+)?(exam|answers|results)/, /pagar\s+para\s+(passar|ser aprovado)/, /aprovacao\s+garantida/,
  /(ادفع|دفع)\s+(لتنجح|للنجاح)/, /نجاح\s+مضمون/, /تسريب\s+(الامتحان|الاختبار)/,
];
const MEET = [/(rendez[- ]vous|retrouve[- ]moi|rencontre[- ]moi|on se voit|viens chez)/, /(meet me|come over|let.?s meet)/, /(encontre[- ]me|vamos nos encontrar)/, /(قابلني|نلتقي)/];

export function checkContent(text: string, opts: { minor?: boolean; recent?: string[]; maxLen?: number } = {}): { ok: boolean; hard: ContentFlag[]; soft: ContentFlag[] } {
  const raw = text.trim();
  const hard = new Set<ContentFlag>(); const soft = new Set<ContentFlag>();
  if (!raw) hard.add('empty');
  if (raw.length > (opts.maxLen ?? MAX_BODY)) hard.add('long');
  const s = stripAccents(raw);
  const words = s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (INSULTS.some((w) => (w.includes(' ') ? s.includes(w) : words.includes(w)))) hard.add('insult');
  if (/[\w.+-]+\s?(@|\(at\)|\[at\])\s?[\w-]+\s?(\.|\(dot\)|point)\s?[a-z]{2,}/.test(s)) hard.add('email');
  const digits = raw.replace(/[\s.\-()]/g, '');
  if (/\+?\d{8,}/.test(digits) || /(?:\d[\s.\-()]*){9,}/.test(raw)) hard.add('phone');
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|me|co|info|app|ly|gl)\b)/.test(s)) hard.add('link');
  if (/\b(whatsapp|telegram|snap(chat)?|insta(gram)?|tiktok|facebook|signal|wechat)\b/.test(s) || /(^|\s)@[a-z0-9_.]{3,}/.test(s)) hard.add('handle');
  if (SCAM.some((re) => re.test(s))) hard.add('scam');
  if (MEET.some((re) => re.test(s))) soft.add('meet');
  const letters = [...raw].filter((c) => /\p{L}/u.test(c));
  if (letters.length >= 15 && letters.filter((c) => c !== c.toLowerCase() && c === c.toUpperCase()).length / letters.length > 0.7) soft.add('shouting');
  if (/([!?])\1{3,}/.test(raw)) soft.add('shouting');
  if (opts.recent?.some((r) => r.trim().toLowerCase() === raw.toLowerCase())) soft.add('repeat');
  // Mineur : toute proposition de rencontre est bloquante
  if (opts.minor && soft.has('meet')) { soft.delete('meet'); hard.add('meet'); }
  return { ok: hard.size === 0, hard: [...hard], soft: [...soft] };
}

export type PseudoCheck = { ok: true; value: string } | { ok: false; reason: 'length' | 'chars' | 'personal' | 'real_name' };
/** Pseudonyme seulement : refuse un pseudo qui reprend le nom réel du compte (ou un de ses mots). */
export function checkPseudonym(input: string, realName: string | null | undefined): PseudoCheck {
  const c = checkNickname(input);
  if (!c.ok) return c;
  const norm = (x: string) => stripAccents(x).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const p = norm(c.value); const real = norm(realName ?? '');
  if (real && (p === real || real.split(' ').some((w) => w.length >= 3 && p.split(' ').includes(w)))) return { ok: false, reason: 'real_name' };
  return { ok: true, value: c.value };
}

/** Limites de débit anti-spam : { max actes, fenêtre en ms }. */
export const LIMITS = {
  post: [{ max: 3, windowMs: 60_000 }, { max: 30, windowMs: 3_600_000 }],
  report: [{ max: 10, windowMs: 3_600_000 }],
  dm: [{ max: 8, windowMs: 60_000 }, { max: 60, windowMs: 3_600_000 }],
  booking: [{ max: 5, windowMs: 3_600_000 }],
  review: [{ max: 5, windowMs: 3_600_000 }],
} as const;
export type LimitedAction = keyof typeof LIMITS;

/** `times` = horodatages des actes passés ; retourne le délai d'attente (ms) ou 0 si autorisé. */
export function rateCheck(action: LimitedAction, times: number[], now: number): number {
  let wait = 0;
  for (const { max, windowMs } of LIMITS[action]) {
    const inWin = times.filter((x) => x > now - windowMs).sort((a, b) => a - b);
    if (inWin.length >= max) wait = Math.max(wait, inWin[inWin.length - max] + windowMs - now);
  }
  return wait;
}

export type GuardianState = 'none' | 'pending' | 'verified' | 'declined';
export type PeerKind = 'unknown' | 'adult' | 'minor_peer';
export type DmDecision = { allowed: boolean; reason?: 'minor_unknown_adult' | 'minor_no_guardian' };
/** Mineur : jamais de message privé avec un adulte ou un inconnu ; avec un autre mineur seulement si le parent a validé. */
export function canDirectMessage(minor: boolean, guardian: GuardianState, peer: PeerKind): DmDecision {
  if (!minor) return { allowed: true };
  if (peer !== 'minor_peer') return { allowed: false, reason: 'minor_unknown_adult' };
  if (guardian !== 'verified') return { allowed: false, reason: 'minor_no_guardian' };
  return { allowed: true };
}
