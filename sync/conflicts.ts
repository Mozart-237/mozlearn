import type { JsonRecord } from './types';
import { moduleConflicts } from '../db/modules';

export type Strategy = 'server_wins' | 'last_write_wins' | 'merge_progress';

// Qui a raison quand le téléphone et le serveur ont modifié la même donnée
const CORE_STRATEGIES: Record<string, Strategy> = {
  entitlements: 'server_wins', // l'accès premium : le serveur décide toujours
  attempts: 'server_wins',
  attempt_answers: 'server_wins',
  xp_events: 'server_wins',
  essay_submissions: 'last_write_wins',
  users: 'last_write_wins',
  user_goals: 'last_write_wins',
  bookmarks: 'last_write_wins',
  reminders: 'last_write_wins',
  flashcard_reviews: 'last_write_wins',
  topic_stats: 'last_write_wins',
  question_reports: 'server_wins', // le statut (corrigé / rejeté) est décidé côté équipe
  error_notebook: 'last_write_wins',
  lesson_progress: 'merge_progress', // on ne fait jamais reculer la progression
  user_streaks: 'merge_progress',
};

export const CONFLICT_STRATEGIES: Record<string, Strategy> = {
  ...CORE_STRATEGIES,
  ...moduleConflicts(),
};

const DEFAULT_STRATEGY: Strategy = 'last_write_wins';
const MAX_FIELDS = ['percent', 'last_position_sec', 'best'];

function stamp(record: JsonRecord): number {
  const value =
    record['updated_at'] ?? record['last_reviewed_at'] ?? record['last_seen_at'] ?? 0;
  return typeof value === 'number' ? value : 0;
}

function lastWriteWins(local: JsonRecord, remote: JsonRecord): JsonRecord {
  return stamp(local) > stamp(remote) ? local : remote;
}

function mergeProgress(local: JsonRecord, remote: JsonRecord): JsonRecord {
  const out: JsonRecord = { ...lastWriteWins(local, remote) };
  for (const field of MAX_FIELDS) {
    const a = local[field];
    const b = remote[field];
    if (typeof a === 'number' && typeof b === 'number') out[field] = Math.max(a, b);
  }
  if (local['status'] === 'completed' || remote['status'] === 'completed') {
    out['status'] = 'completed';
  }
  return out;
}

export function resolveConflict(
  entity: string,
  local: JsonRecord,
  remote: JsonRecord,
): JsonRecord {
  // Une copie déjà corrigée (IA ou tuteur) n'est jamais écrasée par le téléphone
  if (
    entity === 'essay_submissions' &&
    (remote['status'] === 'ai_graded' || remote['status'] === 'tutor_graded')
  ) {
    return remote;
  }

  switch (CONFLICT_STRATEGIES[entity] ?? DEFAULT_STRATEGY) {
    case 'server_wins':
      return remote;
    case 'merge_progress':
      return mergeProgress(local, remote);
    default:
      return lastWriteWins(local, remote);
  }
}
