import type { Messages } from '../../i18n';
import type { RefusalCode } from './guard';
import type { AiNotice } from './transport';

type C = Messages['wp_e'];
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
export function refusalTexts(c: C): Record<RefusalCode, string> {
  return { injection: c.refInjection, inappropriate: c.refInappropriate, off_topic: c.refOffTopic, official_figures: c.refOfficial, empty: c.refEmpty, too_long: c.refTooLong, output_blocked: c.refOutput, no_sources: c.refNoSources, quota: c.refQuota };
}
export function noticeText(c: C, n: AiNotice): string | null {
  switch (n) {
    case 'offline': return c.noticeOffline; case 'quota': return c.noticeQuota; case 'output_blocked': return c.noticeBlocked;
    case 'mode_unsupported': return c.noticeRephrase; case 'socratic_withheld': return c.noticeSocratic; case 'cached': return c.noticeCached;
    case 'no_match': return c.noMatch; default: return null;
  }
}
export function eventText(c: C, e: string): string {
  const m: Record<string, string> = { question: c.evQuestion, input_refused: c.evInputRefused, answer_local: c.evAnswerLocal, answer_remote: c.evAnswerRemote, output_blocked: c.evOutputBlocked, quota_exhausted: c.evQuota, cache_hit: c.evCacheHit, offline_fallback: c.evOffline, report: c.evReport, import: c.evImport, approve: c.evApprove, reject: c.evReject };
  return m[e] ?? e;
}
export function reasonText(c: C, r: string): string {
  const m: Record<string, string> = { wrong: c.reasonWrong, biased: c.reasonBiased, inappropriate: c.reasonInappropriate, no_source: c.reasonNoSource, other: c.reasonOther };
  return m[r] ?? r;
}
