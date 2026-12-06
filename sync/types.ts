import type { SQLiteDatabase } from 'expo-sqlite';

export type SyncOp = 'upsert' | 'delete';
export type JsonRecord = Record<string, unknown>;

// Ce que le téléphone envoie au serveur
export type PushOp = {
  opId: string; // identifiant unique : le serveur ignore les doublons
  entity: string;
  entityId: string;
  op: SyncOp;
  payload: JsonRecord | null; // toujours l'enregistrement complet
  clientTime: number;
};

export type PushResult =
  | { opId: string; status: 'ok' }
  | { opId: string; status: 'conflict'; serverRecord: JsonRecord }
  | { opId: string; status: 'rejected'; reason: string };

// Ce que le serveur renvoie
export type PullChange = {
  entity: string;
  entityId: string;
  op: SyncOp;
  record: JsonRecord | null;
  serverTime: number;
};

export type PullPage = {
  changes: PullChange[];
  nextCursor: string;
  hasMore: boolean;
};

// Le serveur n'existe pas encore : il suffira d'écrire un objet qui respecte ce contrat
export interface SyncTransport {
  push(ops: PushOp[]): Promise<PushResult[]>;
  pull(cursor: string | null, limit: number): Promise<PullPage>;
}

// Écrit une modification venue du serveur dans la bonne table locale
export type ApplyRemote = (db: SQLiteDatabase, change: PullChange) => Promise<void>;

export type SyncReport = {
  status: 'done' | 'offline' | 'busy' | 'error';
  pushed: number;
  pulled: number;
  conflicts: number;
  rejected: number;
  pending: number;
  error?: string;
};
