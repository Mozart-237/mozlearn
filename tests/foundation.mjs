import assert from 'node:assert/strict';
import { createTestDb } from './helpers/db.mjs';
import { quotaLeft, consumeQuota, getPlan } from '../features/entitlements/api.ts';
import { ApiError, isBackendConfigured, apiFetch } from '../integrations/http.ts';

const db = await createTestDb();
let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };

await step('quota : consommation puis blocage, illimité si null', async () => {
  assert.equal(await quotaLeft(db, 'ai', 2), 2);
  assert.equal(await consumeQuota(db, 'ai', 2), true);
  assert.equal(await consumeQuota(db, 'ai', 2), true);
  assert.equal(await consumeQuota(db, 'ai', 2), false);
  assert.equal(await quotaLeft(db, 'ai', 2), 0);
  assert.equal(await consumeQuota(db, 'free', null), true);
});
await step('plan : gratuit sans droit actif', async () => {
  assert.equal(await getPlan(db, null), 'free');
  assert.equal(await getPlan(db, 'inconnu'), 'free');
});
await step('http : sans serveur configuré, échec propre', async () => {
  assert.equal(isBackendConfigured(), false);
  await assert.rejects(() => apiFetch('/v1/ping'), (e) => e instanceof ApiError && e.code === 'unavailable');
});
console.log(`${n} contrôles de fondation réussis`);
