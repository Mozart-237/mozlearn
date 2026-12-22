// Lot b1 : signalement d'une information erronée / d'un faux concours (validation pure + contrat serveur).
import { apiFetch } from '../../integrations/http';

export const REPORT_KINDS = ['wrong_info', 'fake_contest', 'leak', 'scam', 'other'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
export const REPORT_FIELDS = ['dates', 'fees', 'conditions', 'papers', 'program', 'source', 'other'] as const;
export type ReportField = (typeof REPORT_FIELDS)[number];

export type ReportDraft = { kind: ReportKind; field?: ReportField | null; message: string; link?: string | null };
export type ReportError = 'kind' | 'message_short' | 'message_long' | 'link_needed';

export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 800;

export function validateReport(d: ReportDraft): ReportError | null {
  if (!REPORT_KINDS.includes(d.kind)) return 'kind';
  const m = d.message.trim();
  if (m.length < MESSAGE_MIN) return 'message_short';
  if (m.length > MESSAGE_MAX) return 'message_long';
  if ((d.kind === 'fake_contest' || d.kind === 'scam') && !(d.link ?? '').trim() && m.length < 30) return 'link_needed';
  return null;
}

/** Données personnelles : on ne transmet jamais le nom ni le téléphone, seulement l'identifiant du compte. */
export type ReportPayload = { id: string; examId: string | null; kind: ReportKind; field: ReportField | null; message: string; link: string | null; createdAt: number };
export type ReportReceipt = { id: string; status: 'sent'; simulated: boolean };

export interface ReportTransport {
  submit(report: ReportPayload): Promise<ReportReceipt>;
}

/** Simulation (aucun serveur) : accuse réception localement. À libeller « simulation » à l'écran. */
export class MockReportTransport implements ReportTransport {
  async submit(report: ReportPayload): Promise<ReportReceipt> {
    return { id: report.id, status: 'sent', simulated: true };
  }
}

export class HttpReportTransport implements ReportTransport {
  private token?: string;
  constructor(token?: string) {
    this.token = token;
  }
  async submit(report: ReportPayload): Promise<ReportReceipt> {
    const res = await apiFetch<{ id: string }>('/v1/catalog/reports', { method: 'POST', body: report, token: this.token });
    return { id: res.id ?? report.id, status: 'sent', simulated: false };
  }
}
