import * as SecureStore from 'expo-secure-store';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../../db/settings';
import { moduleUserTables } from '../../db/modules';
import {
  applyConsent,
  parseConsents,
  type ConsentKind,
  type ConsentMap,
} from './consents';

export const TOKEN_KEY = 'mozlearn_auth_token';

export async function loadConsents(db: SQLiteDatabase): Promise<ConsentMap> {
  return parseConsents(await getSetting(db, 'consents'));
}

export async function saveConsent(
  db: SQLiteDatabase,
  kind: ConsentKind,
  granted: boolean,
): Promise<ConsentMap> {
  const next = applyConsent(await loadConsents(db), kind, granted, Date.now());
  await setSetting(db, 'consents', JSON.stringify(next));
  return next;
}

// Tables contenant des données personnelles de l'utilisateur, avec la colonne qui les relie à lui
const CORE_USER_TABLES: { table: string; where: string }[] = [
  { table: 'users', where: 'id = ?' },
  { table: 'user_goals', where: 'user_id = ?' },
  { table: 'study_plans', where: 'user_id = ?' },
  { table: 'study_plan_items', where: 'plan_id IN (SELECT id FROM study_plans WHERE user_id = ?)' },
  { table: 'lesson_progress', where: 'user_id = ?' },
  { table: 'attempts', where: 'user_id = ?' },
  { table: 'attempt_answers', where: 'attempt_id IN (SELECT id FROM attempts WHERE user_id = ?)' },
  { table: 'essay_submissions', where: 'user_id = ?' },
  { table: 'topic_stats', where: 'user_id = ?' },
  { table: 'flashcard_reviews', where: 'user_id = ?' },
  { table: 'bookmarks', where: 'user_id = ?' },
  { table: 'xp_events', where: 'user_id = ?' },
  { table: 'user_badges', where: 'user_id = ?' },
  { table: 'user_streaks', where: 'user_id = ?' },
  { table: 'ai_conversations', where: 'user_id = ?' },
  { table: 'ai_messages', where: 'conversation_id IN (SELECT id FROM ai_conversations WHERE user_id = ?)' },
  { table: 'entitlements', where: 'user_id = ?' },
  { table: 'exam_alerts', where: 'user_id = ?' },
  { table: 'error_notebook', where: 'user_id = ?' },
  { table: 'question_reports', where: 'user_id = ?' },
  { table: 'notifications', where: 'user_id = ?' },
  { table: 'reminders', where: 'user_id = ?' },
];

const USER_TABLES = [...CORE_USER_TABLES, ...moduleUserTables()];

export type DataExport = {
  format: 'mozlearn-export';
  version: 1;
  exportedAt: string;
  consents: ConsentMap;
  tables: Record<string, unknown[]>;
};

// Toutes les données personnelles, lisibles (JSON). Aucun jeton ni secret n'est inclus.
export async function exportUserData(db: SQLiteDatabase): Promise<DataExport> {
  const userId = await getSetting(db, 'current_user_id');
  const tables: Record<string, unknown[]> = {};
  if (userId) {
    for (const { table, where } of USER_TABLES) {
      tables[table] = await db.getAllAsync(`SELECT * FROM ${table} WHERE ${where}`, [userId]);
    }
  }
  return {
    format: 'mozlearn-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    consents: await loadConsents(db),
    tables,
  };
}

// Réglages à conserver après une suppression (le contenu de départ et la langue ne sont pas personnels)
const KEEP_SETTINGS = ['seed_version', 'lang', 'pending_remote_deletion'];

// Efface tout ce qui concerne la personne, sur cet appareil.
// Si un compte existe sur le serveur, la demande de suppression est conservée pour être envoyée dès que possible.
export async function deleteAllUserData(db: SQLiteDatabase): Promise<void> {
  const userId = await getSetting(db, 'current_user_id');
  const remote = userId
    ? await db.getFirstAsync<{ remote_id: string | null }>('SELECT remote_id FROM users WHERE id = ?', [userId])
    : null;

  await db.withTransactionAsync(async () => {
    if (userId) {
      for (const { table, where } of [...USER_TABLES].reverse()) {
        await db.runAsync(`DELETE FROM ${table} WHERE ${where}`, [userId]);
      }
    }
    await db.runAsync('DELETE FROM sync_queue');
    await db.runAsync('DELETE FROM sync_state');
    const marks = KEEP_SETTINGS.map(() => '?').join(',');
    await db.runAsync(`DELETE FROM app_settings WHERE key NOT IN (${marks})`, KEEP_SETTINGS);
    if (remote?.remote_id) {
      await setSetting(
        db,
        'pending_remote_deletion',
        JSON.stringify({ remoteId: remote.remote_id, requestedAt: Date.now() }),
      );
    }
  });

  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // pas de jeton à effacer
  }
}
