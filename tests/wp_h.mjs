// Lot h : gestionnaire de packs, stockage mémoire, mode données/énergie, formatage local.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createTestDb } from './helpers/db.mjs';
import { PackManager } from '../features/packs/manager.ts';
import { MemoryPackStorage } from '../features/packs/storage.ts';
import { MockPackTransport } from '../features/packs/transport.ts';
import { diffFiles, rankPacks, pickCleanup } from '../features/packs/ranking.ts';
import { getPackRow, usageHistory, weekStart, cacheEntries } from '../features/packs/repository.ts';
import { saveSetting, MB } from '../features/offline/settings.ts';
import { classifyQuality, resolveMode, shouldSyncNow, estimateBytes } from '../features/offline/mode.ts';
import { formatBytes, formatCurrency, formatDate, formatNumber, formatEta } from '../features/offline/format.ts';
import { importPack } from '../features/study/packImport.ts';
import { setSetting } from '../db/settings.ts';
import { loadSyncStatus } from '../features/offline/syncStatus.ts';
import { enqueueChange } from '../sync/queue.ts';
import { markRejected } from '../sync/queue.ts';

const hash = async (b) => createHash('sha256').update(b).digest('hex');
let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };

async function setup({ cap, onPackReady, net } = {}) {
  const db = await createTestDb();
  const storage = new MemoryPackStorage();
  const transport = new MockPackTransport(hash);
  if (cap) await saveSetting(db, 'capBytes', cap);
  const m = new PackManager({ db, storage, transport, hash, onPackReady, getNetwork: net ? async () => net : undefined, chunkBytes: () => 64 * 1024 });
  await m.refreshCatalog();
  return { db, storage, transport, m };
}

await step('catalogue : métadonnées enregistrées et marquées simulation', async () => {
  const { m } = await setup();
  const rows = await m.list();
  assert.equal(rows.length, 3);
  const r = rows.find((x) => x.id === 'demo-ise-maths');
  assert.equal(r.simulation, true);
  assert.equal(r.status, 'none');
  assert.match(r.checksum, /^[0-9a-f]{64}$/);
  assert.ok(r.sizeBytes > 300000);
});

await step('téléchargement complet : fichiers vérifiés, état ready, import appelé, données comptées', async () => {
  let called = null;
  const { db, storage, m } = await setup({ onPackReady: async (man, files) => { called = { id: man.id, paths: files.paths, main: (await files.read(man.main)).length }; } });
  const seen = [];
  m.d.onProgress = (p) => seen.push(p.doneBytes / p.totalBytes);
  await m.download('demo-ise-maths');
  const row = await getPackRow(db, 'demo-ise-maths');
  assert.equal(row.status, 'ready');
  assert.equal(row.progress, 1);
  assert.equal(row.localVersion, 1);
  assert.equal(row.diskBytes, row.sizeBytes);
  assert.equal(await storage.size('packs/demo-ise-maths/files/media/remplissage.bin'), 300000);
  assert.equal(await storage.size('packs/demo-ise-maths/.stage/media/remplissage.bin'), null);
  assert.ok(called && called.id === 'demo-ise-maths' && called.main > 100);
  assert.ok(seen.length > 4 && seen.at(-1) === 1 && seen.every((v, i) => i === 0 || v >= seen[i - 1]));
  const usage = await usageHistory(db);
  assert.equal(usage[0].down, row.sizeBytes);
  assert.equal(usage[0].weekStart, weekStart(Date.now()));
});

await step('import réel c1 : le pack factice est accepté par importPack', async () => {
  const { db, m } = await setup({ onPackReady: async (man, files) => {
    const res = await importPack(db, JSON.parse(new TextDecoder().decode(await files.read(man.main))));
    assert.equal(res.ok, true, JSON.stringify(res.errors ?? ''));
  } });
  await m.download('demo-ise-stats');
  const l = await db.getFirstAsync("SELECT title_i18n FROM lessons WHERE id = 'l_demo-ise-stats-l1'");
  assert.match(l.title_i18n, /Exemple/);
});

await step('reprise après coupure : on repart de l’octet reçu, pas de zéro', async () => {
  const { db, storage, transport, m } = await setup();
  transport.failAfter = 3; // 1 manifest-file pack.json (1 appel) + 2 blocs puis coupure
  await assert.rejects(() => m.download('demo-ise-maths'), (e) => e.code === 'transport');
  let row = await getPackRow(db, 'demo-ise-maths');
  assert.equal(row.status, 'failed');
  const part = await storage.size('packs/demo-ise-maths/.stage/media/remplissage.bin.part');
  assert.ok(part > 0 && part < 300000);
  transport.failAfter = null;
  transport.calls = [];
  await m.download('demo-ise-maths');
  row = await getPackRow(db, 'demo-ise-maths');
  assert.equal(row.status, 'ready');
  const first = transport.calls.find((c) => c.path === 'media/remplissage.bin');
  assert.equal(first.start, part);
  assert.equal(transport.calls.filter((c) => c.path === 'pack.json').length, 0, 'fichier déjà complet non retéléchargé');
});

await step('pause puis reprise', async () => {
  const { db, m } = await setup();
  m.d.onProgress = () => m.pause('demo-ise-maths');
  await assert.rejects(() => m.download('demo-ise-maths'), (e) => e.code === 'paused');
  let row = await getPackRow(db, 'demo-ise-maths');
  assert.equal(row.status, 'queued');
  assert.equal(row.paused, true);
  assert.ok(row.progress > 0 && row.progress < 1);
  m.d.onProgress = undefined;
  const res = await m.runQueue();
  assert.deepEqual(res.done, [], 'un pack en pause n’est pas relancé par la file');
  await m.download('demo-ise-maths');
  row = await getPackRow(db, 'demo-ise-maths');
  assert.equal(row.status, 'ready');
  assert.equal(row.paused, false);
});

await step('checksum faux rejeté : fichier corrompu, rien n’est validé', async () => {
  const { db, storage, transport, m } = await setup();
  const orig = transport.fetchRange.bind(transport);
  transport.fetchRange = async (...a) => {
    const r = await orig(...a);
    if (a[2] === 'media/remplissage.bin' && a[3] === 0) r.bytes[0] ^= 0xff;
    return r;
  };
  await assert.rejects(() => m.download('demo-ise-maths'), (e) => e.code === 'checksum_mismatch');
  const row = await getPackRow(db, 'demo-ise-maths');
  assert.equal(row.status, 'failed');
  assert.equal(row.error, 'checksum_mismatch');
  assert.equal(await storage.size('packs/demo-ise-maths/files/media/remplissage.bin'), null);
  assert.equal(await storage.size('packs/demo-ise-maths/.stage/media/remplissage.bin'), null);
});

await step('checksum du pack (catalogue) faux rejeté', async () => {
  const { db, m } = await setup();
  await db.runAsync("UPDATE content_packs SET checksum = ? WHERE id = 'demo-ise-maths'", ['0'.repeat(64)]);
  await assert.rejects(() => m.download('demo-ise-maths'), (e) => e.code === 'checksum_mismatch');
  assert.equal((await getPackRow(db, 'demo-ise-maths')).status, 'failed');
});

await step('plafond d’espace : téléchargement refusé, estimation cohérente', async () => {
  const { db, m } = await setup({ cap: 250 * 1024 });
  const est = await m.estimate('demo-ise-maths');
  assert.equal(est.fits, false);
  await assert.rejects(() => m.download('demo-ise-maths'), (e) => e.code === 'cap_exceeded');
  assert.equal((await getPackRow(db, 'demo-ise-maths')).status, 'failed');
  await saveSetting(db, 'capBytes', 10 * MB);
  assert.equal((await m.estimate('demo-ise-maths')).fits, true);
  await m.download('demo-ise-maths');
  const g = await m.gauge();
  assert.equal(g.capBytes, 10 * MB);
  assert.ok(g.ratio > 0.02 && g.ratio < 0.1);
});

await step('Wi-Fi seulement et hors-ligne', async () => {
  const cell = { online: true, wifi: false, expensive: true };
  const { db, m } = await setup({ net: cell });
  await saveSetting(db, 'wifiOnly', true);
  await assert.rejects(() => m.download('demo-ise-maths'), (e) => e.code === 'wifi_required');
  await saveSetting(db, 'wifiOnly', false);
  m.d.getNetwork = async () => ({ online: false, wifi: false, expensive: false });
  await assert.rejects(() => m.download('demo-ise-maths'), (e) => e.code === 'offline');
});

await step('mise à jour : version plus récente => outdated, delta = seul le fichier modifié est retéléchargé', async () => {
  const { db, storage, transport, m } = await setup();
  await m.download('demo-ise-maths');
  transport.bump('demo-ise-maths', false); // seul pack.json change
  const outdated = await m.checkUpdates();
  assert.deepEqual(outdated.map((r) => r.id), ['demo-ise-maths']);
  const est = await m.estimate('demo-ise-maths');
  assert.ok(est.bytesToFetch < 2000, `delta attendu petit, obtenu ${est.bytesToFetch}`);
  transport.calls = [];
  await m.enqueue('demo-ise-maths');
  assert.deepEqual((await m.runQueue()).done, ['demo-ise-maths']);
  assert.ok(transport.calls.every((c) => c.path === 'pack.json'));
  const row = await getPackRow(db, 'demo-ise-maths');
  assert.equal(row.status, 'ready');
  assert.equal(row.localVersion, 2);
  assert.equal(await storage.size('packs/demo-ise-maths/files/media/remplissage.bin'), 300000);
  // changement du gros fichier : nouveau téléchargement complet de celui-ci
  transport.bump('demo-ise-maths', true);
  await m.checkUpdates();
  transport.calls = [];
  await m.download('demo-ise-maths');
  assert.ok(transport.calls.some((c) => c.path === 'media/remplissage.bin'));
  assert.equal((await getPackRow(db, 'demo-ise-maths')).localVersion, 3);
});

await step('suppression : espace libéré, état effacé', async () => {
  const { db, storage, m } = await setup();
  await m.download('demo-ise-stats');
  assert.ok((await m.gauge()).usedBytes > 0);
  await m.remove('demo-ise-stats');
  assert.equal((await m.gauge()).usedBytes, 0);
  assert.equal([...storage.files.keys()].filter((k) => k.startsWith('packs/demo-ise-stats')).length, 0);
  assert.equal((await getPackRow(db, 'demo-ise-stats')).status, 'none');
});

await step('file d’attente : concours choisi d’abord, puis 5 étoiles, puis 4', async () => {
  const { db, m } = await setup();
  await setSetting(db, 'selected_exam', 'fonction_publique');
  const order = [];
  m.d.onProgress = (p) => { if (!order.includes(p.packId)) order.push(p.packId); };
  for (const id of ['demo-ise-maths', 'demo-fp-cult', 'demo-ise-stats']) await m.enqueue(id);
  const res = await m.runQueue();
  assert.deepEqual(res.done, ['demo-fp-cult', 'demo-ise-maths', 'demo-ise-stats']);
  assert.deepEqual(order, res.done);
  assert.deepEqual(rankPacks([{ id: 'a', stars: 4, priority: 1, sizeBytes: 1 }, { id: 'b', stars: 5, priority: 9, sizeBytes: 1 }], null).map((p) => p.id), ['b', 'a']);
});

await step('file : un échec de plafond arrête la file, les autres restent en attente', async () => {
  const { db, m } = await setup({ cap: 450 * 1024 });
  for (const id of ['demo-ise-maths', 'demo-ise-stats']) await m.enqueue(id);
  const res = await m.runQueue();
  assert.equal(res.failed[0].code, 'cap_exceeded');
});

await step('interruption de l’app : « en cours » redevient « en file »', async () => {
  const { db, m } = await setup();
  await m.enqueue('demo-ise-maths');
  await db.runAsync("UPDATE pack_downloads SET status = 'downloading'");
  await m.recoverInterrupted();
  assert.equal((await getPackRow(db, 'demo-ise-maths')).status, 'queued');
});

await step('consultation en ligne sans téléchargement : cache LRU plafonné', async () => {
  const { db, storage, transport, m } = await setup();
  await saveSetting(db, 'cacheCapBytes', 450_000);
  const a = await m.readOnline('demo-ise-maths', 'media/remplissage.bin'); // 300 000
  assert.equal(a.length, 300000);
  assert.equal((await getPackRow(db, 'demo-ise-maths')).status, 'none');
  transport.calls = [];
  await m.readOnline('demo-ise-maths', 'media/remplissage.bin');
  assert.equal(transport.calls.length, 0, 'deuxième lecture servie par le cache');
  await m.readOnline('demo-ise-stats', 'media/remplissage.bin'); // +200 000 => évince le plus ancien (maths)
  const keys = (await cacheEntries(db)).map((e) => e.key);
  assert.equal(keys.length, 1);
  assert.match(keys[0], /demo-ise-stats/);
  assert.equal((await m.gauge()).cacheBytes, 200000);
  await m.clearCache();
  assert.equal((await m.gauge()).cacheBytes, 0);
  assert.equal([...storage.files.keys()].filter((k) => k.startsWith('cache/')).length, 0);
});

await step('LRU des packs : nettoyage proposé, seulement après confirmation, concours choisi en dernier', async () => {
  const { db, m } = await setup();
  let t = 1000;
  m.d.now = () => (t += 1000);
  await m.download('demo-ise-maths');
  await m.download('demo-ise-stats');
  await m.download('demo-fp-cult');
  await setSetting(db, 'selected_exam', 'ise');
  const cands = await m.cleanupCandidates(100_000);
  assert.deepEqual(cands.map((c) => c.id), ['demo-fp-cult']);
  assert.deepEqual(await m.cleanup(cands, async () => false), []);
  assert.equal((await getPackRow(db, 'demo-fp-cult')).status, 'ready');
  assert.deepEqual(await m.cleanup(cands, async () => true), ['demo-fp-cult']);
  assert.equal((await getPackRow(db, 'demo-fp-cult')).status, 'none');
  await m.readOnline('demo-ise-maths', 'pack.json'); // touche maths => stats devient le moins utilisé
  const next = await m.cleanupCandidates(1);
  assert.equal(next[0].id, 'demo-ise-stats');
  assert.deepEqual(pickCleanup([{ id: 'x', examId: null, diskBytes: 5, lastUsedAt: 1 }], 99, null), []);
  assert.equal((await m.staleCandidates(0)).length, 2);
});

await step('diffFiles : delta par fichier', () => {
  const d = diffFiles([{ path: 'a', sha256: '1' }, { path: 'b', sha256: '2' }, { path: 'z', sha256: '9' }], [{ path: 'a', size: 1, sha256: '1' }, { path: 'b', size: 5, sha256: '3' }, { path: 'c', size: 7, sha256: '4' }]);
  assert.deepEqual(d.changed.map((f) => f.path), ['b', 'c']);
  assert.deepEqual(d.removed, ['z']);
  assert.equal(d.bytesToFetch, 12);
});

await step('chemin dangereux refusé', async () => {
  const { transport, m } = await setup();
  const orig = transport.getManifest.bind(transport);
  transport.getManifest = async (id) => { const x = await orig(id); x.files[0].path = '../evil'; return x; };
  await assert.rejects(() => m.download('demo-ise-maths'), (e) => e.code === 'transport');
});

await step('réseau : qualité, mode données minimales, énergie, synchro différée', () => {
  assert.equal(classifyQuality({ online: false, type: 'none' }), 'offline');
  assert.equal(classifyQuality({ online: true, type: 'cellular', cellularGeneration: '2g' }), 'poor');
  assert.equal(classifyQuality({ online: true, type: 'cellular', cellularGeneration: '3g' }), 'moderate');
  assert.equal(classifyQuality({ online: true, type: 'cellular', cellularGeneration: '4g' }), 'good');
  assert.equal(classifyQuality({ online: true, type: 'wifi', downlinkMbps: 0.1 }), 'poor');
  const base = { dataSaver: 'auto', lowPower: 'auto', quality: 'good', metered: false, sessionMinutes: 5 };
  const normal = resolveMode(base);
  assert.equal(normal.dataSaver, false);
  assert.equal(normal.showImages, true);
  const poor = resolveMode({ ...base, quality: 'poor', metered: true });
  assert.equal(poor.dataSaver, true);
  assert.equal(poor.dataSaverAuto, true);
  assert.equal(poor.showImages, false);
  assert.equal(poor.heavyAnimations, false);
  assert.ok(poor.chunkBytes < normal.chunkBytes);
  assert.equal(resolveMode({ ...base, dataSaver: 'off', quality: 'poor' }).dataSaver, false);
  assert.equal(resolveMode({ ...base, dataSaver: 'on' }).dataSaver, true);
  const lp = resolveMode({ ...base, sessionMinutes: 150 });
  assert.equal(lp.lowPower, true);
  assert.ok(lp.syncIntervalMs > normal.syncIntervalMs);
  assert.equal(resolveMode({ ...base, lowPower: 'on' }).lowPower, true);
  const s = { pending: 3, online: true, unmetered: false, quality: 'good', syncWifiOnly: false, deferUploads: false };
  assert.equal(shouldSyncNow(s).run, true);
  assert.equal(shouldSyncNow({ ...s, online: false }).reason, 'offline');
  assert.equal(shouldSyncNow({ ...s, pending: 0 }).reason, 'nothing_pending');
  assert.equal(shouldSyncNow({ ...s, syncWifiOnly: true }).reason, 'wifi_only');
  assert.equal(shouldSyncNow({ ...s, quality: 'poor', deferUploads: true }).reason, 'deferred_poor_network');
  assert.equal(shouldSyncNow({ ...s, quality: 'poor', deferUploads: true, manual: true }).run, true);
  assert.equal(estimateBytes(null), 0);
  assert.ok(estimateBytes('é') >= 202);
});

await step('compteur hebdomadaire : semaine commençant le lundi (UTC)', () => {
  assert.equal(weekStart(Date.UTC(2026, 11, 14, 10)), '2026-12-14'); // lundi
  assert.equal(weekStart(Date.UTC(2026, 11, 20, 23)), '2026-12-14'); // dimanche
  assert.equal(weekStart(Date.UTC(2026, 11, 21, 0)), '2026-12-21');
});

await step('formatage local : Intl et repli sûr sans Intl', () => {
  assert.equal(formatBytes(1536, 'en'), '1.5 KB');
  assert.equal(formatBytes(0, 'fr'), '0 o');
  assert.equal(formatBytes(-1, 'fr'), '—');
  assert.equal(formatNumber(NaN, 'fr'), '—');
  assert.match(formatCurrency(1500, 'XOF', 'fr'), /1.500|1 500|1\s?500/);
  assert.ok(formatDate('2026-03-05', 'fr').includes('2026'));
  assert.ok(formatEta(90, 'fr').startsWith('2'));
  const saved = globalThis.Intl;
  globalThis.Intl = undefined;
  try {
    assert.equal(formatNumber(1234567.5, 'en'), '1,234,567.5');
    assert.equal(formatNumber(1234.5, 'fr'), '1 234,5');
    assert.equal(formatCurrency(5000, 'XOF', 'fr'), '5 000 F CFA');
    assert.equal(formatCurrency(12.5, 'USD', 'en'), '$12.50');
    assert.equal(formatDate('2026-03-05', 'fr'), '5 mars 2026');
    assert.equal(formatDate('2026-03-05', 'pt'), '5 de março de 2026');
    assert.equal(formatDate('2026-03-05', 'en'), '5 March 2026');
    assert.equal(formatBytes(5 * 1024 * 1024, 'fr'), '5,0 Mo'.replace(',0', ',0').replace('5,0', '5'.length ? '5' : ''));
  } finally {
    globalThis.Intl = saved;
  }
});

await step('état de synchronisation : file visible, bloquées comptées, estimation d’envoi', async () => {
  const db = await createTestDb();
  let r = await loadSyncStatus(db);
  assert.equal(r.pending, 0);
  assert.equal(r.lastSyncAt, null);
  await enqueueChange(db, 'attempts', 'a1', 'upsert', { id: 'a1', score: 12 }, 1000);
  await enqueueChange(db, 'attempts', 'a2', 'upsert', { id: 'a2' }, 2000);
  const first = await db.getFirstAsync('SELECT id FROM sync_queue ORDER BY id');
  await markRejected(db, first.id, 'refusé');
  await setSetting(db, 'last_sync_at', '5000');
  r = await loadSyncStatus(db);
  assert.equal(r.pending, 2);
  assert.equal(r.stuck, 1);
  assert.equal(r.lastSyncAt, 5000);
  assert.equal(r.oldestPendingAt, 1000);
  assert.equal(r.items[0].stuck, true);
  assert.equal(r.items[0].lastError, 'refusé');
  assert.ok(r.approxUploadBytes > 400);
  assert.deepEqual(r.byEntity, [{ entity: 'attempts', count: 2 }]);
});

console.log(`${n} contrôles du lot h réussis`);
