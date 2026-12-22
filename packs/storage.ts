import type { PackStorage } from './types';

/** Stockage en mémoire : tests, simulation et repli. Un seul `fail` programmable pour simuler une coupure. */
export class MemoryPackStorage implements PackStorage {
  files = new Map<string, Uint8Array>();
  capacity: number | null;
  constructor(capacity: number | null = null) {
    this.capacity = capacity;
  }
  async size(path: string) {
    return this.files.get(path)?.length ?? null;
  }
  async write(path: string, bytes: Uint8Array) {
    this.files.set(path, bytes.slice());
  }
  async append(path: string, bytes: Uint8Array) {
    const old = this.files.get(path) ?? new Uint8Array(0);
    const out = new Uint8Array(old.length + bytes.length);
    out.set(old, 0);
    out.set(bytes, old.length);
    this.files.set(path, out);
  }
  async read(path: string) {
    const f = this.files.get(path);
    if (!f) throw new Error(`fichier absent : ${path}`);
    return f.slice();
  }
  async move(from: string, to: string) {
    const f = this.files.get(from);
    if (!f) throw new Error(`fichier absent : ${from}`);
    this.files.set(to, f);
    this.files.delete(from);
  }
  async remove(path: string) {
    this.files.delete(path);
  }
  async removeDir(path: string) {
    const prefix = path.endsWith('/') ? path : `${path}/`;
    for (const k of [...this.files.keys()]) if (k.startsWith(prefix)) this.files.delete(k);
  }
  async freeBytes() {
    if (this.capacity === null) return null;
    let used = 0;
    for (const f of this.files.values()) used += f.length;
    return Math.max(0, this.capacity - used);
  }
}
