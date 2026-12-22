// Back-office MozLearn : JavaScript natif, aucune dépendance, aucune donnée inventée (tout vient de l'API du serveur).
import { views, NAV } from './views.js';

export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  const add = (c) => {
    if (Array.isArray(c)) c.forEach(add);
    else if (c instanceof Node) el.append(c);
    else if (c !== false && c != null) el.append(document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}

const ERRORS = {
  unauthorized: 'Session expirée ou invalide.', forbidden: 'Votre rôle ne permet pas cette action.', invalid: 'Valeur invalide', rate_limited: 'Trop de tentatives, patientez un instant.',
  self_review_forbidden: 'Un auteur ne peut pas relire son propre travail.', double_review_required: 'Deux relectures distinctes sont nécessaires.', second_person_required: 'Une autre personne doit valider.',
  publish_blocked: 'Publication bloquée', validation_failed: 'Contenu invalide', bad_state: 'Action impossible dans l\'état actuel.', already_reviewed: 'Vous avez déjà relu cette version.',
  license_invalid: 'Licence absente ou expirée : publication bloquée.', nothing_to_publish: 'Aucun élément publié pour cette matière et cette langue.', cannot_demote_self: 'Vous ne pouvez pas retirer votre propre rôle administrateur.',
  not_found: 'Introuvable.', invalid_json: 'JSON invalide.', too_large: 'Fichier trop volumineux.',
};
const BLOCKERS = { license_missing: 'licence manquante (obligatoire pour une annale)', license_invalid_or_expired: 'licence expirée ou invalide', sources_missing: 'aucune source citée', double_review_required: 'double relecture incomplète' };
export function explain(e) {
  const b = e.body ?? {};
  let msg = ERRORS[b.error] ?? `Erreur ${e.status ?? ''} ${b.error ?? e.message ?? ''}`;
  if (b.field) msg += ` : ${b.field}`;
  if (b.blockers) msg += ` — ${b.blockers.map((x) => BLOCKERS[x] ?? x).join(' ; ')}`;
  if (b.errors) msg += ` — ${b.errors.slice(0, 5).map((x) => `${x.path} ${x.message}`).join(' ; ')}`;
  if (b.approvals !== undefined && b.required) msg += ` (${b.approvals}/${b.required})`;
  return msg;
}

// ---- Session (sessionStorage : disparaît à la fermeture de l'onglet)
const store = {
  get() { try { return JSON.parse(sessionStorage.getItem('mz_session') ?? 'null'); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem('mz_session', JSON.stringify(v)) : sessionStorage.removeItem('mz_session'); } catch { /* stockage indisponible */ } },
};
let session = store.get();
export let me = null;

async function raw(method, path, body, token, extra = {}) {
  const r = await fetch(path, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined, ...extra });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) throw Object.assign(new Error(data?.error ?? 'http'), { status: r.status, body: data });
  return data;
}
export async function api(method, path, body) {
  if (!session) throw Object.assign(new Error('unauthorized'), { status: 401, body: { error: 'unauthorized' } });
  try {
    return await raw(method, path, body, session.token);
  } catch (e) {
    if (e.status !== 401) throw e;
    try {
      const r = await raw('POST', '/v1/identity/token/refresh', { refreshToken: session.refreshToken });
      session = { ...session, token: r.token, refreshToken: r.refreshToken };
      store.set(session);
      return await raw(method, path, body, session.token);
    } catch {
      logout();
      throw e;
    }
  }
}

export function toast(msg, err = false) {
  const t = h('div', { class: `toast${err ? ' err' : ''}`, role: err ? 'alert' : 'status' }, msg);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), err ? 9000 : 4000);
}
export const can = (perm) => !!me?.permissions?.includes(perm);
export const fmtDate = (ms) => (ms ? new Date(ms).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const pct = (r) => (r == null ? '—' : `${Math.round(r * 1000) / 10} %`);

// ---- Thème
const root = document.documentElement;
function setTheme(t) { root.dataset.theme = t; try { localStorage.setItem('mz_theme', t); } catch { /* ignoré */ } }
try { setTheme(localStorage.getItem('mz_theme') || 'auto'); } catch { /* ignoré */ }
$('#themeBtn').addEventListener('click', () => {
  const dark = root.dataset.theme === 'dark' || (root.dataset.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  setTheme(dark ? 'light' : 'dark');
});

// ---- Connexion par OTP
function showLogin() {
  $('#app').hidden = true;
  $('#login').hidden = false;
  const form = $('#loginForm');
  const msg = $('#loginMsg');
  let email = '';
  const step1 = () => {
    form.replaceChildren(
      h('div', { class: 'field' }, h('label', { for: 'em' }, 'Adresse e-mail'), h('input', { id: 'em', type: 'email', autocomplete: 'email', required: true })),
      h('button', { class: 'btn', type: 'submit' }, 'Recevoir un code'),
    );
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      email = $('#em').value.trim();
      try { await raw('POST', '/v1/identity/email/request', { email }); msg.textContent = ''; step2(); } catch (e) { msg.textContent = explain(e); }
    };
    $('#em').focus();
  };
  const step2 = () => {
    form.replaceChildren(
      h('div', { class: 'field' }, h('label', { for: 'cd' }, 'Code à 6 chiffres'), h('input', { id: 'cd', inputmode: 'numeric', pattern: '[0-9]{6}', maxlength: '6', autocomplete: 'one-time-code', required: true }), h('span', { class: 'help' }, `Envoyé à ${email}`)),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'submit' }, 'Se connecter'), h('button', { class: 'btn ghost', type: 'button', onclick: step1 }, 'Changer d\'e-mail')),
    );
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      try {
        const r = await raw('POST', '/v1/identity/email/verify', { email, code: $('#cd').value.trim(), label: 'Back-office', platform: 'web' });
        session = { token: r.token, refreshToken: r.refreshToken };
        store.set(session);
        msg.textContent = '';
        await boot();
      } catch (e) { msg.textContent = e.status === 400 ? 'Code incorrect ou expiré.' : explain(e); }
    };
    $('#cd').focus();
  };
  step1();
}
export async function logout() {
  try { if (session) await raw('POST', '/v1/identity/logout', {}, session.token); } catch { /* déjà expirée */ }
  session = null;
  store.set(null);
  me = null;
  showLogin();
}
$('#logoutBtn').addEventListener('click', logout);
$('#menuBtn').addEventListener('click', () => {
  const nav = $('#nav');
  const open = nav.classList.toggle('open');
  $('#menuBtn').setAttribute('aria-expanded', String(open));
});

// ---- Navigation
function renderNav() {
  const nav = $('#nav');
  nav.replaceChildren();
  let group = '';
  for (const item of NAV) {
    if (item.perm && !can(item.perm)) continue;
    if (item.group !== group) { group = item.group; nav.append(h('div', { class: 'group' }, group)); }
    nav.append(h('a', { href: `#/${item.id}`, 'data-id': item.id }, item.label));
  }
}
async function route() {
  const [, id = 'tableau', ...rest] = location.hash.split('/');
  const view = views[id] ?? views.tableau;
  const main = $('#main');
  for (const a of document.querySelectorAll('.nav a')) a.toggleAttribute('aria-current', a.dataset.id === id), a.getAttribute('aria-current') === '' && a.setAttribute('aria-current', 'page');
  $('#nav').classList.remove('open');
  $('#menuBtn').setAttribute('aria-expanded', 'false');
  main.replaceChildren(h('p', { class: 'muted', role: 'status' }, 'Chargement…'));
  try {
    const content = await view(rest.map(decodeURIComponent));
    main.replaceChildren(...[].concat(content));
    document.title = `${main.querySelector('h1')?.textContent ?? 'Back-office'} — MozLearn`;
  } catch (e) {
    main.replaceChildren(h('h1', {}, 'Erreur'), h('p', { class: 'msg', role: 'alert' }, explain(e)));
  }
  main.focus({ preventScroll: true });
}
window.addEventListener('hashchange', route);

async function boot() {
  try {
    me = await api('GET', '/v1/me');
  } catch {
    return showLogin();
  }
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#who').textContent = `${me.email ?? me.phone ?? me.id} · ${me.roles.join(', ')}`;
  renderNav();
  if (!location.hash) location.hash = '#/tableau';
  route();
}
boot();
