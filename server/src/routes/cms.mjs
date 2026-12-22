// CMS : rédaction -> relecture -> validation -> publication ; versionnage, double relecture, fiabilité, sources, licences, import en masse.
import { ApiError, str, optStr, oneOf, obj, arr, id as vId, uid, parse, json, int } from '../util.mjs';
import { audit, page } from '../lib.mjs';
import { tx } from '../db.mjs';
import { validateItemBody, validatePack } from '../packvalidate.mjs';

export const KINDS = ['lesson', 'qcm', 'annale', 'programme'];
export const REVIEWS_REQUIRED = 2;

export function register(app) {
  const { db, now } = app;

  const licenseValid = (licId) => {
    if (!licId) return false;
    const l = db.prepare('SELECT * FROM licenses WHERE id=?').get(licId);
    if (!l) return false;
    const today = new Date(now()).toISOString().slice(0, 10);
    return (!l.valid_from || l.valid_from <= today) && (!l.valid_until || l.valid_until >= today);
  };
  const approvals = (itemId, version) => db.prepare("SELECT reviewer_id FROM cms_reviews WHERE item_id=? AND version=? AND decision='approve'").all(itemId, version).map((r) => r.reviewer_id);

  /** Score de fiabilité 0-100, calculé uniquement depuis des faits vérifiables (formule documentée dans docs/architecture/ARCHITECTURE.md). */
  function reliability(item, ver) {
    const sources = parse(ver.sources, []);
    const n = approvals(item.id, ver.version).length;
    const v = validateItemBody(item.kind, parse(ver.body, {}));
    const parts = {
      sources: Math.min(3, sources.length) * 15, // 45 max : sources citées
      reviews: Math.min(REVIEWS_REQUIRED, n) * 20, // 40 max : relectures humaines distinctes
      license: item.kind === 'annale' ? (licenseValid(item.license_id) ? 10 : 0) : 10, // 10 : licence valide (annales) / sans objet
      clean: v.errors.length === 0 && v.warnings.length === 0 ? 5 : 0, // 5 : aucune alerte de validation
    };
    return { score: Object.values(parts).reduce((a, b) => a + b, 0), parts };
  }

  const itemOut = (i) => ({ id: i.id, kind: i.kind, title: i.title, lang: i.lang, subject: i.subject, exam: i.exam, licenseId: i.license_id, status: i.status, currentVersion: i.current_version, publishedVersion: i.published_version, createdBy: i.created_by, createdAt: i.created_at, updatedAt: i.updated_at });
  const getItem = (itemId) => {
    const i = db.prepare('SELECT * FROM cms_items WHERE id=?').get(itemId);
    if (!i) throw new ApiError(404, 'not_found');
    return i;
  };
  const sources = (v) => arr(v ?? [], 'sources', { max: 20 }).map((s, k) => {
    const o = obj(s, `sources[${k}]`);
    return { title: str(o.title, 'sources.title', { max: 200 }), url: optStr(o.url, 'sources.url', { max: 400, re: /^https:\/\// }) };
  });
  const addVersion = (itemId, version, body, srcs, by) => db.prepare('INSERT INTO cms_versions(item_id,version,body,sources,created_by,created_at) VALUES(?,?,?,?,?,?)').run(itemId, version, json(body), json(srcs), by, now());

  app.route('GET', '/v1/admin/cms/items', { perm: 'cms.read' }, (ctx) => {
    const { limit, offset } = page(ctx.query);
    const w = [];
    const p = [];
    for (const k of ['status', 'kind', 'lang', 'subject']) if (ctx.query[k]) { w.push(`${k}=?`); p.push(ctx.query[k]); }
    const rows = db.prepare(`SELECT * FROM cms_items ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY updated_at DESC LIMIT ? OFFSET ?`).all(...p, limit, offset);
    return { items: rows.map(itemOut) };
  });

  app.route('POST', '/v1/admin/cms/items', { perm: 'cms.write' }, (ctx) => {
    const b = obj(ctx.body);
    const kind = oneOf(b.kind, 'kind', KINDS);
    const licenseId = b.licenseId == null ? null : vId(b.licenseId, 'licenseId');
    if (licenseId && !db.prepare('SELECT id FROM licenses WHERE id=?').get(licenseId)) throw new ApiError(400, 'invalid', 'licenseId');
    const itemId = uid('c_');
    tx(db, () => {
      db.prepare('INSERT INTO cms_items(id,kind,title,lang,subject,exam,license_id,status,current_version,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(
        itemId, kind, str(b.title, 'title', { max: 300 }), oneOf(b.lang, 'lang', ['fr', 'en', 'ar', 'pt']), optStr(b.subject, 'subject', { max: 80 }), optStr(b.exam, 'exam', { max: 80 }), licenseId, 'draft', 1, ctx.user.id, now(), now(),
      );
      addVersion(itemId, 1, obj(b.body, 'body'), sources(b.sources), ctx.user.id);
      audit(app, ctx.user, 'cms.create', itemId, { kind });
    });
    return { id: itemId, version: 1, status: 'draft' };
  });

  app.route('GET', '/v1/admin/cms/items/:id', { perm: 'cms.read' }, (ctx) => {
    const i = getItem(ctx.params.id);
    const versions = db.prepare('SELECT version, created_by, created_at FROM cms_versions WHERE item_id=? ORDER BY version DESC').all(i.id);
    const cur = db.prepare('SELECT * FROM cms_versions WHERE item_id=? AND version=?').get(i.id, i.current_version);
    const reviews = db.prepare('SELECT version, reviewer_id, decision, note, created_at FROM cms_reviews WHERE item_id=? ORDER BY id').all(i.id);
    return { ...itemOut(i), body: parse(cur.body, {}), sources: parse(cur.sources, []), versions, reviews, reliability: reliability(i, cur), validation: validateItemBody(i.kind, parse(cur.body, {})), licenseValid: i.license_id ? licenseValid(i.license_id) : null, approvalsRequired: REVIEWS_REQUIRED, approvals: approvals(i.id, i.current_version).length };
  });
  app.route('GET', '/v1/admin/cms/items/:id/versions/:v', { perm: 'cms.read' }, (ctx) => {
    const v = db.prepare('SELECT * FROM cms_versions WHERE item_id=? AND version=?').get(ctx.params.id, Number(ctx.params.v));
    if (!v) throw new ApiError(404, 'not_found');
    return { version: v.version, body: parse(v.body), sources: parse(v.sources, []), createdBy: v.created_by, createdAt: v.created_at };
  });

  // Toute modification crée une NOUVELLE version et ramène l'élément en rédaction (les relectures valent pour une version précise).
  app.route('PUT', '/v1/admin/cms/items/:id', { perm: 'cms.write' }, (ctx) => {
    const i = getItem(ctx.params.id);
    const b = obj(ctx.body);
    if (i.created_by !== ctx.user.id && !ctx.user.roles.includes('admin')) throw new ApiError(403, 'forbidden');
    const cur = db.prepare('SELECT * FROM cms_versions WHERE item_id=? AND version=?').get(i.id, i.current_version);
    const v = i.current_version + 1;
    const licenseId = b.licenseId === undefined ? i.license_id : b.licenseId == null ? null : vId(b.licenseId, 'licenseId');
    tx(db, () => {
      addVersion(i.id, v, b.body === undefined ? parse(cur.body) : obj(b.body, 'body'), b.sources === undefined ? parse(cur.sources, []) : sources(b.sources), ctx.user.id);
      db.prepare("UPDATE cms_items SET title=?, license_id=?, status='draft', current_version=?, updated_at=? WHERE id=?").run(b.title === undefined ? i.title : str(b.title, 'title', { max: 300 }), licenseId, v, now(), i.id);
      audit(app, ctx.user, 'cms.edit', i.id, { version: v });
    });
    return { id: i.id, version: v, status: 'draft' };
  });
  app.route('POST', '/v1/admin/cms/items/:id/restore', { perm: 'cms.write' }, (ctx) => {
    const i = getItem(ctx.params.id);
    const from = db.prepare('SELECT * FROM cms_versions WHERE item_id=? AND version=?').get(i.id, int(ctx.body.version, 'version', { min: 1 }));
    if (!from) throw new ApiError(404, 'not_found');
    const v = i.current_version + 1;
    tx(db, () => {
      addVersion(i.id, v, parse(from.body), parse(from.sources, []), ctx.user.id);
      db.prepare("UPDATE cms_items SET status='draft', current_version=?, updated_at=? WHERE id=?").run(v, now(), i.id);
      audit(app, ctx.user, 'cms.restore', i.id, { from: from.version, version: v });
    });
    return { id: i.id, version: v, status: 'draft' };
  });

  const transition = (i, to) => {
    db.prepare('UPDATE cms_items SET status=?, updated_at=? WHERE id=?').run(to, now(), i.id);
  };

  app.route('POST', '/v1/admin/cms/items/:id/submit', { perm: 'cms.write' }, (ctx) => {
    const i = getItem(ctx.params.id);
    if (i.status !== 'draft') throw new ApiError(409, 'bad_state', { status: i.status });
    const cur = db.prepare('SELECT * FROM cms_versions WHERE item_id=? AND version=?').get(i.id, i.current_version);
    const v = validateItemBody(i.kind, parse(cur.body));
    if (v.errors.length) throw new ApiError(422, 'validation_failed', { errors: v.errors });
    transition(i, 'in_review');
    audit(app, ctx.user, 'cms.submit', i.id, { version: i.current_version });
    return { id: i.id, status: 'in_review', warnings: v.warnings };
  });

  app.route('POST', '/v1/admin/cms/items/:id/review', { perm: 'cms.review' }, (ctx) => {
    const i = getItem(ctx.params.id);
    if (i.status !== 'in_review') throw new ApiError(409, 'bad_state', { status: i.status });
    const cur = db.prepare('SELECT * FROM cms_versions WHERE item_id=? AND version=?').get(i.id, i.current_version);
    if (cur.created_by === ctx.user.id || i.created_by === ctx.user.id) throw new ApiError(403, 'self_review_forbidden'); // l'auteur ne relit jamais son propre travail
    const decision = oneOf(ctx.body.decision, 'decision', ['approve', 'changes']);
    const note = optStr(ctx.body.note, 'note', { max: 1000 });
    if (decision === 'changes' && !note) throw new ApiError(400, 'invalid', 'note');
    try {
      db.prepare('INSERT INTO cms_reviews(item_id,version,reviewer_id,decision,note,created_at) VALUES(?,?,?,?,?,?)').run(i.id, i.current_version, ctx.user.id, decision, note, now());
    } catch {
      throw new ApiError(409, 'already_reviewed');
    }
    if (decision === 'changes') transition(i, 'draft');
    audit(app, ctx.user, 'cms.review', i.id, { version: i.current_version, decision });
    return { id: i.id, decision, approvals: approvals(i.id, i.current_version).length, required: REVIEWS_REQUIRED };
  });

  app.route('POST', '/v1/admin/cms/items/:id/validate', { perm: 'cms.publish' }, (ctx) => {
    const i = getItem(ctx.params.id);
    if (i.status !== 'in_review') throw new ApiError(409, 'bad_state', { status: i.status });
    const approved = approvals(i.id, i.current_version);
    if (approved.length < REVIEWS_REQUIRED) throw new ApiError(409, 'double_review_required', { approvals: approved.length, required: REVIEWS_REQUIRED });
    if (approved.includes(ctx.user.id) || i.created_by === ctx.user.id) throw new ApiError(403, 'second_person_required');
    transition(i, 'validated');
    audit(app, ctx.user, 'cms.validate', i.id, { version: i.current_version });
    return { id: i.id, status: 'validated' };
  });

  app.route('POST', '/v1/admin/cms/items/:id/publish', { perm: 'cms.publish' }, (ctx) => {
    const i = getItem(ctx.params.id);
    if (i.status !== 'validated') throw new ApiError(409, 'bad_state', { status: i.status });
    const cur = db.prepare('SELECT * FROM cms_versions WHERE item_id=? AND version=?').get(i.id, i.current_version);
    const srcs = parse(cur.sources, []);
    const blockers = [];
    if (i.kind === 'annale' && !i.license_id) blockers.push('license_missing');
    if (i.license_id && !licenseValid(i.license_id)) blockers.push('license_invalid_or_expired');
    if (['lesson', 'annale', 'programme'].includes(i.kind) && srcs.length === 0) blockers.push('sources_missing');
    if (approvals(i.id, i.current_version).length < REVIEWS_REQUIRED) blockers.push('double_review_required');
    if (blockers.length) throw new ApiError(409, 'publish_blocked', { blockers });
    tx(db, () => {
      db.prepare("UPDATE cms_items SET status='published', published_version=?, updated_at=? WHERE id=?").run(i.current_version, now(), i.id);
      audit(app, ctx.user, 'cms.publish', i.id, { version: i.current_version });
    });
    return { id: i.id, status: 'published', publishedVersion: i.current_version };
  });
  app.route('POST', '/v1/admin/cms/items/:id/archive', { perm: 'cms.publish' }, (ctx) => {
    const i = getItem(ctx.params.id);
    db.prepare("UPDATE cms_items SET status='archived', published_version=NULL, updated_at=? WHERE id=?").run(now(), i.id);
    audit(app, ctx.user, 'cms.archive', i.id);
    return { id: i.id, status: 'archived' };
  });

  // ---- Registre des licences (annales et contenus tiers)
  const licOut = (l) => ({ id: l.id, name: l.name, holder: l.holder, terms: l.terms, scope: l.scope, validFrom: l.valid_from, validUntil: l.valid_until, evidenceUrl: l.evidence_url, valid: licenseValid(l.id), createdAt: l.created_at });
  app.route('GET', '/v1/admin/licenses', { perm: 'cms.read' }, () => ({ licenses: db.prepare('SELECT * FROM licenses ORDER BY created_at DESC').all().map(licOut) }));
  const date = (v, f) => (v == null ? null : str(v, f, { re: /^\d{4}-\d{2}-\d{2}$/ }));
  app.route('POST', '/v1/admin/licenses', { perm: 'license.manage' }, (ctx) => {
    const b = obj(ctx.body);
    const lid = uid('lic_');
    db.prepare('INSERT INTO licenses(id,name,holder,terms,scope,valid_from,valid_until,evidence_url,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(
      lid, str(b.name, 'name', { max: 200 }), str(b.holder, 'holder', { max: 200 }), optStr(b.terms, 'terms', { max: 2000 }), optStr(b.scope, 'scope', { max: 300 }), date(b.validFrom, 'validFrom'), date(b.validUntil, 'validUntil'), optStr(b.evidenceUrl, 'evidenceUrl', { max: 400, re: /^https:\/\// }), ctx.user.id, now(),
    );
    audit(app, ctx.user, 'license.create', lid);
    return { id: lid };
  });
  app.route('PUT', '/v1/admin/licenses/:id', { perm: 'license.manage' }, (ctx) => {
    const b = obj(ctx.body);
    const l = db.prepare('SELECT * FROM licenses WHERE id=?').get(ctx.params.id);
    if (!l) throw new ApiError(404, 'not_found');
    db.prepare('UPDATE licenses SET name=?, holder=?, terms=?, scope=?, valid_from=?, valid_until=?, evidence_url=? WHERE id=?').run(
      b.name === undefined ? l.name : str(b.name, 'name', { max: 200 }), b.holder === undefined ? l.holder : str(b.holder, 'holder', { max: 200 }), b.terms === undefined ? l.terms : optStr(b.terms, 'terms', { max: 2000 }),
      b.scope === undefined ? l.scope : optStr(b.scope, 'scope', { max: 300 }), b.validFrom === undefined ? l.valid_from : date(b.validFrom, 'validFrom'), b.validUntil === undefined ? l.valid_until : date(b.validUntil, 'validUntil'),
      b.evidenceUrl === undefined ? l.evidence_url : optStr(b.evidenceUrl, 'evidenceUrl', { max: 400, re: /^https:\/\// }), l.id,
    );
    audit(app, ctx.user, 'license.update', l.id);
    return { id: l.id };
  });

  // ---- Import en masse (JSON de pack / CSV de QCM) ; mêmes règles que scripts/validate-pack.mjs
  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let q = false;
    for (let k = 0; k < text.length; k++) {
      const c = text[k];
      if (q) {
        if (c === '"' && text[k + 1] === '"') { cell += '"'; k++; } else if (c === '"') q = false; else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',' || c === ';') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[k + 1] === '\n') k++;
        row.push(cell); cell = '';
        if (row.some((x) => x.trim())) rows.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell);
    if (row.some((x) => x.trim())) rows.push(row);
    return rows;
  }
  function csvToQuestions(text) {
    const rows = parseCsv(text);
    if (rows.length < 2) throw new ApiError(422, 'validation_failed', { errors: [{ path: 'csv', message: 'en-tête et au moins une ligne attendus' }] });
    const head = rows[0].map((h) => h.trim());
    for (const need of ['topic', 'chapter', 'statement', 'correct']) if (!head.includes(need)) throw new ApiError(422, 'validation_failed', { errors: [{ path: 'csv', message: `colonne « ${need} » manquante` }] });
    return rows.slice(1).map((r) => {
      const g = (n) => (r[head.indexOf(n)] ?? '').trim();
      const choices = head.filter((h) => /^choice\d+$/.test(h)).map((h) => g(h)).filter(Boolean);
      const good = new Set(g('correct').split(/[|+]/).map((x) => Number(x.trim())));
      return {
        topic: g('topic'), chapter: g('chapter'), kind: g('kind') || (good.size > 1 ? 'multiple' : 'single'), statement: g('statement'),
        choices: choices.map((label, idx) => ({ label, correct: good.has(idx + 1) })), explanation: g('explanation') || undefined,
        difficulty: g('difficulty') ? Number(g('difficulty')) : undefined,
      };
    });
  }

  app.route('POST', '/v1/admin/import', { perm: 'cms.write', maxBody: 12_000_000 }, (ctx) => {
    const b = obj(ctx.body);
    const format = oneOf(b.format, 'format', ['json', 'csv']);
    const dryRun = b.dryRun === true;
    const licenseId = b.licenseId == null ? null : vId(b.licenseId, 'licenseId');
    const planned = []; // { kind, title, lang, subject, exam, body }
    let report;
    if (format === 'json') {
      const pack = typeof b.content === 'string' ? parse(b.content) : b.content;
      report = validatePack(pack);
      if (report.errors.length) throw new ApiError(422, 'validation_failed', { errors: report.errors, warnings: report.warnings });
      const subj = pack.scope.subject;
      for (const t of pack.topics ?? []) planned.push({ kind: 'programme', title: t.name, subject: t.subject ?? subj, body: { topics: [t] } });
      for (const l of pack.lessons ?? []) planned.push({ kind: 'lesson', title: l.title, subject: subj, body: { topic: l.topic, format: l.format ?? 'latex', body: l.body, durationMin: l.durationMin, difficulty: l.difficulty, provenance: l.provenance } });
      for (const q of pack.questions ?? []) planned.push({ kind: 'qcm', title: q.statement.slice(0, 80), subject: subj, body: { ...q, id: undefined } });
      for (const a of pack.annales ?? []) planned.push({ kind: 'annale', title: a.title, subject: subj, exam: a.exam, body: { ...a, id: undefined } });
      for (const p of planned) {
        p.lang = pack.lang;
        p.exam = p.exam ?? pack.scope.exam ?? null;
      }
    } else {
      const lang = oneOf(b.lang, 'lang', ['fr', 'en', 'ar', 'pt']);
      const subject = str(b.subject, 'subject', { max: 80 });
      const qs = csvToQuestions(String(b.content ?? ''));
      const errors = [];
      qs.forEach((q, k) => {
        const r = validateItemBody('qcm', q);
        r.errors.forEach((e) => errors.push({ path: `ligne ${k + 2} : ${e.path}`, message: e.message }));
      });
      if (errors.length) throw new ApiError(422, 'validation_failed', { errors });
      report = { errors: [], warnings: [], counts: { questions: qs.length } };
      for (const q of qs) planned.push({ kind: 'qcm', title: q.statement.slice(0, 80), lang, subject, exam: optStr(b.exam, 'exam', { max: 80 }), body: q });
    }
    if (planned.length > 5000) throw new ApiError(422, 'validation_failed', { errors: [{ path: 'content', message: '5000 éléments maximum' }] });
    if (dryRun) return { dryRun: true, counts: report.counts, warnings: report.warnings, wouldCreate: planned.length };
    const ids = [];
    tx(db, () => {
      for (const p of planned) {
        const itemId = uid('c_');
        db.prepare('INSERT INTO cms_items(id,kind,title,lang,subject,exam,license_id,status,current_version,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(
          itemId, p.kind, p.title, p.lang, p.subject ?? null, p.exam ?? null, p.kind === 'annale' || licenseId ? licenseId : null, 'draft', 1, ctx.user.id, now(), now(),
        );
        addVersion(itemId, 1, JSON.parse(json(p.body)), [], ctx.user.id);
        ids.push(itemId);
      }
      audit(app, ctx.user, 'cms.import', null, { format, created: ids.length });
    });
    return { created: ids.length, ids: ids.slice(0, 500), counts: report.counts, warnings: report.warnings, note: 'Tout est créé en brouillon : relecture et validation humaines obligatoires avant publication.' };
  });
}
