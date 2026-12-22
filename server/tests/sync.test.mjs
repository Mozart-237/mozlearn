import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';

const op = (opId, entity, entityId, payload, extra = {}) => ({ opId, entity, entityId, op: 'upsert', payload, clientTime: 1000, ...extra });

test('push idempotent : un rejeu renvoie le même résultat sans doublon', async () => {
  const s = await start();
  try {
    const u = await s.user();
    const body = { ops: [op('a1', 'bookmarks', 'b1', { id: 'b1', updated_at: 10 })] };
    const r1 = await s.api('POST', '/v1/sync/push', body, u.token);
    assert.deepEqual(r1.body.results, [{ opId: 'a1', status: 'ok' }]);
    const r2 = await s.api('POST', '/v1/sync/push', body, u.token);
    assert.deepEqual(r2.body.results, r1.body.results);
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM sync_records').get().n, 1);
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM sync_ops').get().n, 1);
  } finally { await s.close(); }
});

test('conflits : last_write_wins, server_wins, merge_progress', async () => {
  const s = await start();
  try {
    const u = await s.user();
    const push = (o) => s.api('POST', '/v1/sync/push', { ops: [o] }, u.token).then((r) => r.body.results[0]);
    // last_write_wins : le plus récent gagne
    assert.equal((await push(op('1', 'bookmarks', 'x', { v: 'serveur', updated_at: 50 }))).status, 'ok');
    const old = await push(op('2', 'bookmarks', 'x', { v: 'vieux', updated_at: 40 }));
    assert.equal(old.status, 'conflict');
    assert.equal(old.serverRecord.v, 'serveur');
    assert.equal((await push(op('3', 'bookmarks', 'x', { v: 'neuf', updated_at: 60 }))).status, 'ok');
    // server_wins : une fois créé, le serveur a raison
    assert.equal((await push(op('4', 'attempts', 'at1', { score: 3, updated_at: 1 }))).status, 'ok');
    const sw = await push(op('5', 'attempts', 'at1', { score: 99, updated_at: 999 }));
    assert.equal(sw.status, 'conflict');
    assert.equal(sw.serverRecord.score, 3);
    // merge_progress : la progression ne recule jamais
    await push(op('6', 'lesson_progress', 'l1', { percent: 80, status: 'in_progress', updated_at: 10 }));
    assert.equal((await push(op('7', 'lesson_progress', 'l1', { percent: 30, status: 'completed', updated_at: 20 }))).status, 'ok');
    const pulled = (await s.api('GET', '/v1/sync/pull', undefined, u.token)).body.changes.find((c) => c.entity === 'lesson_progress');
    assert.equal(pulled.record.percent, 80);
    assert.equal(pulled.record.status, 'completed');
    // suppression : l'enregistrement revient comme « delete »
    assert.equal((await push({ opId: '8', entity: 'bookmarks', entityId: 'x', op: 'delete', payload: null, clientTime: 1e9 })).status, 'ok');
    const del = (await s.api('GET', '/v1/sync/pull', undefined, u.token)).body.changes.find((c) => c.entity === 'bookmarks');
    assert.equal(del.op, 'delete');
    assert.equal(del.record, null);
  } finally { await s.close(); }
});

test('un téléphone ne peut jamais écrire un droit d\'accès, un reçu ou un consentement parental', async () => {
  const s = await start();
  try {
    const u = await s.user();
    const res = (await s.api('POST', '/v1/sync/push', { ops: ['entitlements', 'i_receipt', 'a1_guardian_consents'].map((e, i) => op(`f${i}`, e, 'z', { planId: 'premium', updated_at: 1 })) }, u.token)).body.results;
    assert.ok(res.every((r) => r.status === 'rejected' && r.reason === 'server_owned'));
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM sync_records').get().n, 0);
  } finally { await s.close(); }
});

test('pull : curseur, pagination, isolation entre utilisateurs, validation', async () => {
  const s = await start();
  try {
    const a = await s.user();
    const b = await s.user();
    const ops = Array.from({ length: 5 }, (_, i) => op(`o${i}`, 'bookmarks', `k${i}`, { updated_at: i }));
    await s.api('POST', '/v1/sync/push', { ops }, a.token);
    const p1 = await s.api('GET', '/v1/sync/pull?limit=2', undefined, a.token);
    assert.equal(p1.body.changes.length, 2);
    assert.equal(p1.body.hasMore, true);
    const p2 = await s.api('GET', `/v1/sync/pull?limit=10&cursor=${p1.body.nextCursor}`, undefined, a.token);
    assert.equal(p2.body.changes.length, 3);
    assert.equal(p2.body.hasMore, false);
    const p3 = await s.api('GET', `/v1/sync/pull?cursor=${p2.body.nextCursor}`, undefined, a.token);
    assert.equal(p3.body.changes.length, 0);
    assert.equal(p3.body.nextCursor, p2.body.nextCursor);
    assert.equal((await s.api('GET', '/v1/sync/pull', undefined, b.token)).body.changes.length, 0);
    const bad = await s.api('POST', '/v1/sync/push', { ops: [op('x', 'Bad Entity!', 'a', { a: 1 }), op('y', 'bookmarks', 'a', 'pas un objet')] }, a.token);
    assert.ok(bad.body.results.every((r) => r.status === 'rejected'));
    assert.equal((await s.api('POST', '/v1/sync/push', { ops: new Array(101).fill(op('z', 'bookmarks', 'a', {})) }, a.token)).status, 400);
    assert.equal((await s.api('POST', '/v1/sync/push', { ops: [] })).status, 401);
  } finally { await s.close(); }
});
