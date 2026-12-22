// Types du gestionnaire de packs (lot h). Aucun import React / Expo : testable avec Node.

export type PackContent = 'lessons' | 'qcm' | 'flashcards' | 'annales' | 'corrections' | 'mindmaps' | 'media';

/** Une entrée du catalogue serveur (GET /v1/packs). */
export type PackMeta = {
  id: string;
  /** 'exam' | 'subject' | 'topic' (colonne content_packs.scope) */
  scope: 'exam' | 'subject' | 'topic';
  scopeId: string;
  /** code du concours concerné (pour la priorité au concours choisi) */
  examId?: string | null;
  title: string;
  lang: string;
  version: number;
  sizeBytes: number;
  /** SHA-256 (hex) = SHA-256 de la concaténation des `sha256` des fichiers du manifeste, dans l'ordre */
  checksum: string;
  url: string;
  includes: PackContent[];
  /** date ISO AAAA-MM-JJ de publication */
  updatedAt: string;
  /** plus petit = plus important */
  priority: number;
  /** étoiles du concours (5 puis 4 en premier) */
  stars?: number;
  /** vrai si le pack est factice (transport simulation) */
  simulation?: boolean;
};

export type ManifestFile = { path: string; size: number; sha256: string };

/** GET /v1/packs/{id}/manifest */
export type PackManifest = {
  id: string;
  version: number;
  /** fichier principal : JSON `mozlearn-pack` (docs/PACK_FORMAT.md) */
  main: string;
  files: ManifestFile[];
  simulation?: boolean;
};

export type RangeResult = { bytes: Uint8Array; total: number };

export interface PackTransport {
  readonly simulation: boolean;
  listPacks(): Promise<PackMeta[]>;
  getManifest(packId: string): Promise<PackManifest>;
  /** octets [start, end) du fichier ; end absent = jusqu'à la fin. Équivalent HTTP : en-tête Range. */
  fetchRange(packId: string, version: number, path: string, start: number, end?: number): Promise<RangeResult>;
}

/** Stockage de fichiers (chemins relatifs, séparateur `/`). */
export interface PackStorage {
  size(path: string): Promise<number | null>; // null = absent
  write(path: string, bytes: Uint8Array): Promise<void>;
  append(path: string, bytes: Uint8Array): Promise<void>;
  read(path: string): Promise<Uint8Array>;
  move(from: string, to: string): Promise<void>; // écrase la cible
  remove(path: string): Promise<void>;
  removeDir(path: string): Promise<void>;
  /** espace libre de l'appareil si connu */
  freeBytes?(): Promise<number | null>;
}

export type Hasher = (bytes: Uint8Array) => Promise<string>;

export type PackStatus = 'queued' | 'downloading' | 'ready' | 'failed' | 'outdated';

export type PackFileAccess = { paths: string[]; read(path: string): Promise<Uint8Array> };

/** Point d'appel d'import (module c1 : importPack). Retourne true si le contenu est importé. */
export type OnPackReady = (manifest: PackManifest, files: PackFileAccess) => Promise<void>;

export type NetworkLite = { online: boolean; wifi: boolean; expensive: boolean };

export type PackErrorCode =
  | 'cap_exceeded'
  | 'wifi_required'
  | 'offline'
  | 'checksum_mismatch'
  | 'transport'
  | 'paused'
  | 'unknown_pack'
  | 'import_failed';

export class PackError extends Error {
  code: PackErrorCode;
  constructor(code: PackErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PackError';
    this.code = code;
  }
}

export type PackRow = {
  id: string;
  scope: string;
  scopeId: string;
  examId: string | null;
  title: string;
  lang: string;
  version: number;
  sizeBytes: number;
  checksum: string | null;
  url: string;
  includes: PackContent[];
  updatedAt: string | null;
  priority: number;
  stars: number;
  simulation: boolean;
  status: PackStatus | 'none';
  progress: number;
  localVersion: number | null;
  paused: boolean;
  diskBytes: number;
  lastUsedAt: number | null;
  error: string | null;
};
