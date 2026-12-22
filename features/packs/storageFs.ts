// Stockage de packs sur expo-file-system (API objet : File / Directory / Paths, SDK 54+). Fichier réservé à l'application.
import { Directory, File, Paths } from 'expo-file-system';
import type { PackStorage } from './types';

function fileOf(path: string): File {
  return new File(Paths.document, 'mozlearn', ...path.split('/'));
}
function dirOf(path: string): Directory {
  return new Directory(Paths.document, 'mozlearn', ...path.split('/'));
}
function ensureParent(f: File) {
  const parent = f.parentDirectory;
  if (!parent.exists) parent.create({ intermediates: true, idempotent: true });
}

export class ExpoPackStorage implements PackStorage {
  async size(path: string) {
    const f = fileOf(path);
    return f.exists ? f.size ?? 0 : null;
  }
  async write(path: string, bytes: Uint8Array) {
    const f = fileOf(path);
    ensureParent(f);
    if (f.exists) f.delete();
    f.create();
    f.write(bytes);
  }
  async append(path: string, bytes: Uint8Array) {
    const f = fileOf(path);
    ensureParent(f);
    if (!f.exists) f.create();
    const h = f.open();
    try {
      h.offset = h.size ?? 0;
      h.writeBytes(bytes);
    } finally {
      h.close();
    }
  }
  async read(path: string) {
    return fileOf(path).bytes();
  }
  async move(from: string, to: string) {
    const src = fileOf(from);
    const dst = fileOf(to);
    ensureParent(dst);
    if (dst.exists) dst.delete();
    src.move(dst);
  }
  async remove(path: string) {
    const f = fileOf(path);
    if (f.exists) f.delete();
  }
  async removeDir(path: string) {
    const d = dirOf(path);
    if (d.exists) d.delete();
  }
  async freeBytes() {
    try {
      return Paths.availableDiskSpace;
    } catch {
      return null;
    }
  }
}
