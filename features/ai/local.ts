// Repli LOCAL honnête : aucune IA. On cherche dans le contenu déjà présent (leçons, fiches, QCM et leur explication
// via l'index plein texte du lot c1) et on RENVOIE LES PASSAGES CITÉS, rien d'autre. Aucun texte n'est composé.
import type { SQLiteDatabase } from 'expo-sqlite';
import { searchContent } from '../study/search';
import { localized } from '../../db/helpers';
import { richtextToPlain } from '../study/plain';
import type { AiNotice, AiRequest, AiResponse, AiTransport } from './transport';
import type { SourceRef } from './guard';

const ROUTE: Record<string, (ref: string) => string> = {
  lesson: (r) => `/study/lesson?id=${encodeURIComponent(r)}`,
  flashcard: () => '/study/cards',
  question: () => '/study/qcm',
};

export class LocalAiTransport implements AiTransport {
  readonly kind = 'local' as const;
  readonly remote = false;
  private db: SQLiteDatabase;
  constructor(db: SQLiteDatabase) { this.db = db; }

  async ask(req: AiRequest): Promise<AiResponse> {
    const notices: AiNotice[] = ['local_only'];
    const hits = await searchContent(this.db, req.query, { limit: 3 });
    if (hits.length === 0) return { text: '', sources: [], aiGenerated: false, model: null, notices: [...notices, 'no_match'] };
    const sources: SourceRef[] = [];
    for (const h of hits) {
      let snippet = h.snippet;
      if (h.kind === 'question' && req.mode === 'step') {
        // « Explication pas à pas » en local = l'explication de corrigé déjà rédigée dans la base, citée telle quelle.
        const q = await this.db.getFirstAsync<{ explanation_i18n: string | null }>('SELECT explanation_i18n FROM questions WHERE id = ?', [h.ref]);
        const ex = q?.explanation_i18n ? richtextToPlain(localized(q.explanation_i18n, req.lang)) : '';
        if (ex) snippet = ex;
      }
      sources.push({ kind: h.kind, ref: h.ref, title: h.title, snippet: req.mode === 'socratic' ? '' : snippet, url: ROUTE[h.kind]?.(h.ref) });
    }
    if (req.mode === 'rephrase') notices.push('mode_unsupported');
    if (req.mode === 'socratic') notices.push('socratic_withheld');
    const text = req.mode === 'socratic' ? '' : sources.map((s, i) => `[${i + 1}] ${s.title} : ${s.snippet}`).join('\n');
    return { text, sources, aiGenerated: false, model: null, notices };
  }
}
