// Utilitaires communs : erreurs d'API, hachage, validation stricte des entrées.
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export class ApiError extends Error {
  constructor(status, code, detail) {
    super(code);
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}
export class Reply {
  constructor(status, body, headers = {}) {
    this.status = status;
    this.body = body;
    this.headers = headers;
  }
}
export const sha256 = (d) => createHash('sha256').update(d).digest('hex');
export const hmac = (secret, d) => createHmac('sha256', secret).update(d).digest('base64url');
export const uid = (prefix = '') => prefix + randomUUID();
export function safeEq(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
export const json = (v) => JSON.stringify(v);
export const parse = (s, fallback = null) => {
  try {
    return s == null ? fallback : JSON.parse(s);
  } catch {
    return fallback;
  }
};
// Jour UTC AAAA-MM-JJ
export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
export const DAY = 86400000;

const bad = (field) => new ApiError(400, 'invalid', field);
export const str = (v, f, { min = 1, max = 500, re } = {}) => {
  if (typeof v !== 'string') throw bad(f);
  const s = v.trim();
  if (s.length < min || s.length > max || (re && !re.test(s))) throw bad(f);
  return s;
};
export const optStr = (v, f, o = {}) => (v == null || v === '' ? null : str(v, f, { min: 0, ...o }));
export const int = (v, f, { min = -Infinity, max = Infinity } = {}) => {
  if (!Number.isInteger(v) || v < min || v > max) throw bad(f);
  return v;
};
export const num = (v, f, { min = -Infinity, max = Infinity } = {}) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw bad(f);
  return v;
};
export const oneOf = (v, f, list) => {
  if (!list.includes(v)) throw bad(f);
  return v;
};
export const bool = (v, f) => {
  if (typeof v !== 'boolean') throw bad(f);
  return v;
};
export const arr = (v, f, { max = 100, min = 0 } = {}) => {
  if (!Array.isArray(v) || v.length > max || v.length < min) throw bad(f);
  return v;
};
export const obj = (v, f = 'body') => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw bad(f);
  return v;
};
export const email = (v) =>
  str(v, 'email', { max: 254, re: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/ }).toLowerCase();
export const phone = (v) => {
  if (typeof v !== 'string') throw bad('phone');
  return str(v.replace(/[\s.-]/g, ''), 'phone', { re: /^\+[1-9][0-9]{7,14}$/ });
};
export const ID_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
export const id = (v, f = 'id') => str(v, f, { max: 80, re: ID_RE });
// Masque un contact pour les journaux : a***@d***.com, +25***00
export const maskContact = (c) =>
  String(c ?? '').length < 5 ? '***' : `${String(c).slice(0, 2)}***${String(c).slice(-2)}`;
