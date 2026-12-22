import * as SQLite from 'expo-sqlite';
import { MIGRATIONS } from './migrations';
import { crumb } from './crumb';

export const DB_NAME = 'mozlearn.db';

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (const migration of MIGRATIONS) {
    if (migration.version > current) {
      crumb(`db:migration:${migration.version}`);
      await db.execAsync(migration.sql);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    }
  }
}

async function open(): Promise<SQLite.SQLiteDatabase> {
  crumb('db:open');
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await migrate(db);
  crumb('db:ready');
  return db;
}

// Une seule connexion partagée par toute l'application
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!opening) {
    opening = open().catch((error) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}
