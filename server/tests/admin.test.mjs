// Test de fumée du back-office : exécute app.js et chaque vue avec un DOM minimal contre un vrai serveur.
// Détecte les exceptions d'exécution (imports circulaires, API manquante, mauvaise forme de réponse).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { start } from './helpers.mjs';

class FNode {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.style = { setProperty() {} }; this.classList = { add() {}, remove() {}, toggle: () => true }; this.value = ''; this.checked = false; this.textContent = ''; }
  append(...k) { for (const c of k) this.children.push(typeof c === 'string' ? new FText(c) : c); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  toggleAttribute() {}
  addEventListener(ev, fn) { (this.l ??= {})[ev] = fn; }
  querySelector() { return new FNode('x'); }
  querySelectorAll() { return []; }
  focus() {} remove() {} reset() {}
  text() { return this.children.map((c) => (c instanceof FText ? c.t : c.text())).join(' '); }
}
class FText extends FNode { constructor(t) { super('#text'); this.t = t; } }

test('back-office : chaque écran se construit sans erreur, états vides inclus', async () => {
  const s = await start({ config: { refreshTtlSec: 1e9 } });
  try {
    const admin = await s.login('admin@example.test');
    const shared = new Map();
    const doc = { querySelector: (sel) => { if (!shared.has(sel)) shared.set(sel, new FNode(sel)); return shared.get(sel); }, querySelectorAll: () => [], createElement: (t) => new FNode(t), createTextNode: (t) => new FText(t), documentElement: new FNode('html'), title: '' };
    const store = new Map([['mz_session', JSON.stringify({ token: admin.token, refreshToken: admin.refreshToken })]]);
    const ls = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
    Object.assign(globalThis, { document: doc, Node: FNode, sessionStorage: ls, localStorage: ls, matchMedia: () => ({ matches: false }), HashChangeEvent: class {}, confirm: () => true });
    globalThis.location = { hash: '#/tableau' };
    globalThis.window = { addEventListener() {}, dispatchEvent() {} };
    const realFetch = globalThis.fetch;
    globalThis.fetch = (u, o) => realFetch(u.startsWith('/') ? s.base + u : u, o);
    const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'admin');
    const { views, NAV } = await import(pathToFileURL(join(dir, 'views.js')).href + '?t=' + Date.now());
    await new Promise((r) => setTimeout(r, 150)); // boot() d'app.js
    assert.equal(NAV.length, Object.keys(views).length);
    for (const item of NAV) {
      const nodes = [].concat(await views[item.id]([]));
      assert.ok(nodes.length > 0 && nodes[0] instanceof FNode, item.id);
    }
    // détail d'un contenu et d'un ticket
    const author = await s.user(['author']);
    const id = (await s.api('POST', '/v1/admin/cms/items', { kind: 'qcm', title: 'Q', lang: 'fr', subject: 'm', body: { topic: 't', chapter: 'c', kind: 'single', statement: 'S ?', choices: [{ label: 'a', correct: true }, { label: 'b', correct: false }] } }, author.token)).body.id;
    const detail = [].concat(await views.contenus([id]));
    assert.ok(detail.some((n) => n.text().includes('Score de fiabilité')));
    const t = await s.user();
    await s.api('POST', '/v1/support/tickets', { id: 'tk', category: 'bug', subject: 'Sujet', body: 'Corps' }, t.token);
    assert.ok([].concat(await views.tickets(['tk']))[1].text().includes('Sujet'));
    // fichiers statiques : pas de script ni de style en ligne, tout en français
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.ok(html.includes('lang="fr"') && html.includes('prefers-color-scheme') === false && html.includes('skip'));
    const css = readFileSync(join(dir, 'style.css'), 'utf8');
    assert.ok(css.includes('prefers-color-scheme: dark') && css.includes('prefers-reduced-motion') && css.includes('max-width: 860px') && css.includes(':focus-visible'));
    globalThis.fetch = realFetch;
  } finally { await s.close(); }
});
