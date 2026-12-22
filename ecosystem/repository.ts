import type { SQLiteDatabase } from 'expo-sqlite';
import { newId, localized } from '../../db/helpers';
import { enqueueChange } from '../../sync/queue';
import { audit } from '../guardian/repository';
import { importPack, type ImportResult } from '../study/packImport';
import { validatePack } from '../study/pack';
import type { Lang } from '../../i18n';
import { WEBHOOK_EVENTS, slug, validIssuer, validateWebhookUrl, type WebhookEvent } from './logic';
import type { RemoteListing, RemotePartner, EcosystemTransport } from './transport';

export { requireUser } from '../analytics/repository';
export type EDenied = { ok: false; reason: 'invalid_url' | 'invalid_events' | 'invalid' | 'not_found' | 'empty' };

// ---------- Webhooks ----------
export type Webhook = { id: string; url: string; events: WebhookEvent[]; enabled: boolean };
type WRow = { id: string; url: string; events: string; enabled: number };
const toHook = (r: WRow): Webhook => ({ id: r.id, url: r.url, events: JSON.parse(r.events) as WebhookEvent[], enabled: r.enabled === 1 });
export async function addWebhook(db: SQLiteDatabase, userId: string, url: string, events: string[], now: number = Date.now()): Promise<{ ok: true; id: string } | EDenied> {
  if (!validateWebhookUrl(url)) return { ok: false, reason: 'invalid_url' };
  const ev = events.filter((e): e is WebhookEvent => (WEBHOOK_EVENTS as readonly string[]).includes(e));
  if (ev.length === 0) return { ok: false, reason: 'invalid_events' };
  const id = newId('whk');
  await db.runAsync('INSERT INTO g3_webhooks (id, user_id, url, events, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)', [id, userId, url.trim(), JSON.stringify(ev), now, now]);
  await audit(db, userId, 'ecosystem', 'webhook_added', id, now);
  await enqueueChange(db, 'g3_webhook', id, 'upsert', { id, url: url.trim(), events: ev, enabled: true }, now);
  return { ok: true, id };
}
export async function listWebhooks(db: SQLiteDatabase, userId: string): Promise<Webhook[]> {
  return (await db.getAllAsync<WRow>('SELECT id, url, events, enabled FROM g3_webhooks WHERE user_id = ? ORDER BY created_at', [userId])).map(toHook);
}
export async function setWebhookEnabled(db: SQLiteDatabase, userId: string, id: string, enabled: boolean, now: number = Date.now()): Promise<void> {
  await db.runAsync('UPDATE g3_webhooks SET enabled = ?, updated_at = ? WHERE id = ? AND user_id = ?', [enabled ? 1 : 0, now, id, userId]);
  await audit(db, userId, 'ecosystem', `webhook_${enabled ? 'on' : 'off'}`, id, now);
  await enqueueChange(db, 'g3_webhook', id, 'upsert', { id, enabled }, now);
}
export async function removeWebhook(db: SQLiteDatabase, userId: string, id: string, now: number = Date.now()): Promise<void> {
  await db.runAsync('DELETE FROM g3_webhooks WHERE id = ? AND user_id = ?', [id, userId]);
  await audit(db, userId, 'ecosystem', 'webhook_removed', id, now);
  await enqueueChange(db, 'g3_webhook', id, 'delete', null, now);
}

// ---------- SSO (configuration seulement ; l'authentification réelle est faite par le serveur) ----------
export type Sso = { protocol: 'oidc' | 'saml' | 'lti'; issuer: string; clientId: string; status: 'draft' | 'submitted' };
export async function saveSso(db: SQLiteDatabase, userId: string, s: { protocol: Sso['protocol']; issuer: string; clientId?: string }, now: number = Date.now()): Promise<{ ok: true } | EDenied> {
  if (!validIssuer(s.issuer)) return { ok: false, reason: 'invalid_url' };
  await db.runAsync(`INSERT INTO g3_sso (user_id, protocol, issuer, client_id, status, updated_at) VALUES (?, ?, ?, ?, 'draft', ?)
    ON CONFLICT(user_id, protocol) DO UPDATE SET issuer = excluded.issuer, client_id = excluded.client_id, status = 'draft', updated_at = excluded.updated_at`, [userId, s.protocol, s.issuer.trim(), (s.clientId ?? '').trim() || null, now]);
  await audit(db, userId, 'ecosystem', 'sso_saved', s.protocol, now);
  await enqueueChange(db, 'g3_sso', `${userId}:${s.protocol}`, 'upsert', { protocol: s.protocol, issuer: s.issuer.trim(), clientId: s.clientId ?? null }, now);
  return { ok: true };
}
export async function listSso(db: SQLiteDatabase, userId: string): Promise<Sso[]> {
  return (await db.getAllAsync<{ protocol: Sso['protocol']; issuer: string; client_id: string | null; status: Sso['status'] }>('SELECT * FROM g3_sso WHERE user_id = ? ORDER BY protocol', [userId])).map((r) => ({ protocol: r.protocol, issuer: r.issuer, clientId: r.client_id ?? '', status: r.status }));
}

// ---------- Caches serveur (partenaires, marketplace) : vides en simulation ----------
export async function cachePartners(db: SQLiteDatabase, items: RemotePartner[], simulated: boolean, now: number = Date.now()): Promise<number> {
  if (simulated) return 0;
  for (const p of items) await db.runAsync('INSERT INTO g3_partners (id, name, kind, url, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, kind = excluded.kind, url = excluded.url, updated_at = excluded.updated_at', [p.id, p.name, p.kind, p.url, now]);
  return items.length;
}
export const listPartners = (db: SQLiteDatabase) => db.getAllAsync<{ id: string; name: string; kind: string; url: string | null }>('SELECT id, name, kind, url FROM g3_partners ORDER BY name');
export async function cacheListings(db: SQLiteDatabase, items: RemoteListing[], simulated: boolean, now: number = Date.now()): Promise<number> {
  if (simulated) return 0;
  for (const l of items) await db.runAsync('INSERT INTO g3_market_listings (id, title, author, pack_id, price_amount, price_currency, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET title = excluded.title, author = excluded.author, pack_id = excluded.pack_id, price_amount = excluded.price_amount, price_currency = excluded.price_currency, updated_at = excluded.updated_at', [l.id, l.title, l.author, l.packId, l.priceAmount, l.priceCurrency, now]);
  return items.length;
}
export const listListings = (db: SQLiteDatabase) => db.getAllAsync<{ id: string; title: string; author: string; price_amount: number | null; price_currency: string | null }>('SELECT id, title, author, price_amount, price_currency FROM g3_market_listings ORDER BY title');
export async function refreshEcosystem(db: SQLiteDatabase, tr: EcosystemTransport): Promise<{ partners: number; listings: number; simulated: boolean }> {
  const p = await tr.fetchPartners(); const l = await tr.fetchListings();
  return { partners: await cachePartners(db, p.partners, p.simulated || tr.simulated), listings: await cacheListings(db, l.listings, l.simulated || tr.simulated), simulated: tr.simulated };
}

// ---------- Import / export de contenus au format pack (docs/PACK_FORMAT.md) ----------
/** Exporte thèmes + cartes mémoire d'une matière. Non relu (reviewed = 0) : on ne prétend jamais à une relecture. */
export async function exportPack(db: SQLiteDatabase, subjectId: string, lang: Lang, version = 1, now: number = Date.now()): Promise<{ ok: true; pack: Record<string, unknown> } | EDenied> {
  const topics = await db.getAllAsync<{ id: string; name_i18n: string; summary_i18n: string | null }>('SELECT id, name_i18n, summary_i18n FROM topics WHERE subject_id = ? ORDER BY position', [subjectId]);
  const cards = await db.getAllAsync<{ id: string; topic_id: string; front_i18n: string; back_i18n: string; difficulty: number }>('SELECT f.id, f.topic_id, f.front_i18n, f.back_i18n, f.difficulty FROM flashcards f JOIN topics t ON t.id = f.topic_id WHERE t.subject_id = ?', [subjectId]);
  if (topics.length === 0) return { ok: false, reason: 'empty' };
  const pack = {
    format: 'mozlearn-pack', schema: 1, id: `export-${slug(subjectId)}-${lang}`, version, lang, title: `Export ${subjectId} (${lang})`, scope: { subject: subjectId },
    generated: { by: 'human', date: new Date(now).toISOString().slice(0, 10) }, reviewed: 0,
    topics: topics.map((t) => ({ id: slug(t.id), subject: subjectId, name: localized(t.name_i18n, lang) || t.id, ...(t.summary_i18n ? { summary: localized(t.summary_i18n, lang) } : {}) })),
    flashcards: cards.map((c) => ({ id: slug(c.id), topic: slug(c.topic_id), front: localized(c.front_i18n, lang), back: localized(c.back_i18n, lang), difficulty: Math.min(5, Math.max(1, c.difficulty)) })),
  };
  return { ok: true, pack };
}
/** Vérifie un pack JSON collé par la personne (sans l'importer). */
export function checkPackText(text: string) {
  let v: unknown; try { v = JSON.parse(text); } catch { return { ok: false as const, errors: [{ path: '', message: 'JSON' }], counts: {} as Record<string, number> }; }
  const r = validatePack(v); return { ok: r.ok, errors: r.errors, counts: r.counts, value: v };
}
export async function importPackText(db: SQLiteDatabase, userId: string, text: string, now: number = Date.now()): Promise<ImportResult> {
  let v: unknown; try { v = JSON.parse(text); } catch { return { ok: false, errors: [{ path: '', message: 'JSON' }], warnings: [] }; }
  const r = await importPack(db, v, now);
  if (r.ok) await audit(db, userId, 'ecosystem', 'pack_imported', (v as { id?: string }).id ?? null, now);
  return r;
}
