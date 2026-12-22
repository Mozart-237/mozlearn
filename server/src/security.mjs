// Jetons signés HMAC, RBAC, limitation de débit.
import { createHmac } from 'node:crypto';
import { safeEq, ApiError } from './util.mjs';

// Jeton d'accès : v1.<charge utile base64url>.<signature HMAC-SHA256>. Rotation : le 1er secret signe, tous vérifient.
export function signToken(secrets, payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secrets[0]).update(`v1.${body}`).digest('base64url');
  return `v1.${body}.${sig}`;
}
export function verifyToken(secrets, token, nowSec) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const ok = secrets.some((s) => safeEq(createHmac('sha256', s).update(`v1.${parts[1]}`).digest('base64url'), parts[2]));
  if (!ok) return null;
  try {
    const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    if (typeof p.exp !== 'number' || p.exp <= nowSec) return null;
    return p;
  } catch {
    return null;
  }
}

export const ROLES = ['learner', 'author', 'reviewer', 'publisher', 'moderator', 'support', 'admin'];
// permission -> rôles autorisés (admin a toujours tout)
export const PERMISSIONS = {
  'cms.write': ['author'],
  'cms.review': ['reviewer'],
  'cms.publish': ['publisher'],
  'cms.read': ['author', 'reviewer', 'publisher'],
  'license.manage': ['publisher'],
  'catalog.write': ['author', 'publisher'],
  'catalog.verify': ['reviewer', 'publisher'],
  'packs.publish': ['publisher'],
  'moderation': ['moderator'],
  'support': ['support'],
  'payments.read': ['support'],
  'kpi.read': ['publisher', 'support', 'moderator'],
  'users.read': ['support', 'moderator'],
  'users.manage': [],
  'flags.manage': [],
  'plans.manage': [],
  'payments.refund': [],
  'audit.read': [],
  'tutors.verify': ['moderator'],
  'notifications.send': ['support'],
  'abuse.read': ['moderator', 'support'],
};
export function can(roles, perm) {
  if (roles.includes('admin')) return true;
  const allowed = PERMISSIONS[perm];
  if (!allowed) return false;
  return roles.some((r) => allowed.includes(r));
}
export const permissionsOf = (roles) => Object.keys(PERMISSIONS).filter((p) => can(roles, p));

// Limiteur à fenêtre fixe en mémoire (une instance ; en multi-instances : Redis, voir docs/architecture/ARCHITECTURE.md)
export function createLimiter(now) {
  const buckets = new Map();
  return {
    hit(key, max, windowMs = 60000) {
      const t = now();
      let b = buckets.get(key);
      if (!b || b.reset <= t) {
        b = { count: 0, reset: t + windowMs };
        buckets.set(key, b);
        if (buckets.size > 50000) for (const [k, v] of buckets) if (v.reset <= t) buckets.delete(k);
      }
      b.count++;
      if (b.count > max) throw new ApiError(429, 'rate_limited', { retryAfterSec: Math.ceil((b.reset - t) / 1000) });
    },
  };
}
