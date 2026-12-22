import type { Messages } from '../../../i18n';
import type { Criterion } from '../logic';

type C = Messages['wp_d2'];
export const kindLabel = (c: C, kind: string): string => (c as Record<string, string>)[`kind_${kind}`] ?? kind;
export const critLabel = (c: C, cr: Criterion): string => cr.label ?? (c as Record<string, string>)[`crit_${cr.key ?? cr.id}`] ?? cr.id;
export const levelLabels = (c: C): string[] => [c.level0, c.level1, c.level2, c.level3, c.level4];
export const statusLabel = (c: C, s: string): string => (s === 'draft' ? c.statusDraft : s === 'submitted' ? c.statusSubmitted : c.statusSelfGraded);
