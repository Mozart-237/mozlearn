// Catalogue des concours (docs/api/b1.md) : lecture publique, mises à jour de dates à double contrôle, signalements.
import { ApiError, str, optStr, oneOf, obj, id as vId, int, uid } from '../util.mjs';
import { audit } from '../lib.mjs';
import { tx } from '../db.mjs';

const isoDate = (v, f) => {
  const s = str(v, f, { max: 10, re: /^\d{4}-\d{2}-\d{2}$/ });
  if (Number.isNaN(Date.parse(s + 'T00:00:00Z')) || new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) !== s) throw new ApiError(400, 'invalid', f);
  return s;
};
const exam = (e) => ({ id: e.id, country: e.country, name: e.name, level: e.level, description: e.description, sourceUrl: e.source_url, verified: !!e.verified, updatedAt: e.updated_at });
const event = (e) => ({ id: e.id, examId: e.exam_id, editionId: e.edition_id, kind: e.kind, date: e.date, label: e.label, source: e.source, verified: !!e.verified, updatedAt: e.updated_at });
const edition = (e) => ({ id: e.id, examId: e.exam_id, year: e.year, status: e.status, verified: !!e.verified, updatedAt: e.updated_at });

export function register(app) {
  const { db, now } = app;
  const OPT = { auth: false };

  app.route('GET', '/v1/catalog/exams', OPT, (ctx) => {
    const rows = ctx.query.country ? db.prepare('SELECT * FROM exams WHERE country=? ORDER BY name').all(ctx.query.country.toUpperCase()) : db.prepare('SELECT * FROM exams ORDER BY name').all();
    return { exams: rows.map(exam) };
  });
  app.route('GET', '/v1/catalog/exams/:id', OPT, (ctx) => {
    const e = db.prepare('SELECT * FROM exams WHERE id=?').get(ctx.params.id);
    if (!e) throw new ApiError(404, 'not_found');
    return { ...exam(e), editions: db.prepare('SELECT * FROM exam_editions WHERE exam_id=? ORDER BY year DESC').all(e.id).map(edition), events: db.prepare('SELECT * FROM exam_events WHERE exam_id=? ORDER BY date').all(e.id).map(event) };
  });
  // Flux de mise à jour : tout ce qui a changé depuis `since` (ms). Les données non validées portent verified=false.
  app.route('GET', '/v1/catalog/updates', OPT, (ctx) => {
    const since = Number(ctx.query.since ?? 0) || 0;
    return {
      serverTime: now(),
      exams: db.prepare('SELECT * FROM exams WHERE updated_at>?').all(since).map(exam),
      editions: db.prepare('SELECT * FROM exam_editions WHERE updated_at>?').all(since).map(edition),
      events: db.prepare('SELECT * FROM exam_events WHERE updated_at>?').all(since).map(event),
    };
  });

  app.route('POST', '/v1/catalog/reports', (ctx) => {
    const b = obj(ctx.body);
    const rid = vId(b.id);
    const dup = db.prepare('SELECT id FROM catalog_reports WHERE id=? AND user_id=?').get(rid, ctx.user.id);
    if (dup) return { id: rid }; // idempotent
    const today = db.prepare('SELECT COUNT(*) n FROM catalog_reports WHERE user_id=? AND created_at>?').get(ctx.user.id, now() - 86400000).n;
    if (today >= 20) throw new ApiError(429, 'rate_limited', { retryAfterSec: 3600 });
    const examId = b.examId == null ? null : vId(b.examId, 'examId');
    db.prepare('INSERT INTO catalog_reports(id,user_id,exam_id,kind,field,message,link,created_at) VALUES(?,?,?,?,?,?,?,?)').run(
      rid, ctx.user.id, examId, oneOf(b.kind, 'kind', ['wrong_info', 'fake_contest', 'leak', 'scam', 'other']),
      b.field == null ? null : oneOf(b.field, 'field', ['dates', 'fees', 'conditions', 'papers', 'program', 'source', 'other']),
      str(b.message, 'message', { min: 10, max: 800 }), optStr(b.link, 'link', { max: 300, re: /^https:\/\// }), now(),
    );
    return { id: rid };
  });

  // ---- Écriture (auteurs/éditeurs) : toute donnée écrite repart à verified=0 ; la validation exige une autre personne
  app.route('PUT', '/v1/admin/catalog/exams/:id', { perm: 'catalog.write' }, (ctx) => {
    const b = obj(ctx.body);
    const eid = vId(ctx.params.id);
    db.prepare(`INSERT INTO exams(id,country,name,level,description,source_url,verified,verified_by,updated_at) VALUES(?,?,?,?,?,?,0,NULL,?)
      ON CONFLICT(id) DO UPDATE SET country=excluded.country,name=excluded.name,level=excluded.level,description=excluded.description,source_url=excluded.source_url,verified=0,verified_by=NULL,updated_at=excluded.updated_at`).run(
      eid, str(b.country, 'country', { re: /^[A-Z]{2}$/ }), str(b.name, 'name', { max: 160 }), optStr(b.level, 'level', { max: 60 }), optStr(b.description, 'description', { max: 2000 }),
      optStr(b.sourceUrl, 'sourceUrl', { max: 300, re: /^https:\/\// }), now(),
    );
    db.prepare('INSERT INTO exam_event_history(event_id,old_date,new_date,source,actor_id,ts) VALUES(?,?,?,?,?,?)').run(`exam:${eid}`, null, '0000-00-00', 'exam_edit', ctx.user.id, now());
    audit(app, ctx.user, 'catalog.exam.upsert', eid);
    return { id: eid, verified: false };
  });
  app.route('PUT', '/v1/admin/catalog/editions/:id', { perm: 'catalog.write' }, (ctx) => {
    const b = obj(ctx.body);
    const eid = vId(ctx.params.id);
    const examId = vId(b.examId, 'examId');
    if (!db.prepare('SELECT id FROM exams WHERE id=?').get(examId)) throw new ApiError(404, 'not_found');
    db.prepare(`INSERT INTO exam_editions(id,exam_id,year,status,verified,updated_at) VALUES(?,?,?,?,0,?)
      ON CONFLICT(id) DO UPDATE SET year=excluded.year,status=excluded.status,verified=0,updated_at=excluded.updated_at`).run(eid, examId, int(b.year, 'year', { min: 1990, max: 2100 }), oneOf(b.status ?? 'planned', 'status', ['planned', 'open', 'closed', 'done', 'cancelled']), now());
    audit(app, ctx.user, 'catalog.edition.upsert', eid);
    return { id: eid, verified: false };
  });
  app.route('PUT', '/v1/admin/catalog/events/:id', { perm: 'catalog.write' }, (ctx) => {
    const b = obj(ctx.body);
    const eid = vId(ctx.params.id);
    const examId = vId(b.examId, 'examId');
    if (!db.prepare('SELECT id FROM exams WHERE id=?').get(examId)) throw new ApiError(404, 'not_found');
    const date = isoDate(b.date, 'date');
    const source = str(b.source, 'source', { max: 300 }); // toute date doit citer sa source
    const old = db.prepare('SELECT date FROM exam_events WHERE id=?').get(eid);
    tx(db, () => {
      db.prepare(`INSERT INTO exam_events(id,exam_id,edition_id,kind,date,label,source,verified,verified_by,updated_at) VALUES(?,?,?,?,?,?,?,0,NULL,?)
        ON CONFLICT(id) DO UPDATE SET exam_id=excluded.exam_id,edition_id=excluded.edition_id,kind=excluded.kind,date=excluded.date,label=excluded.label,source=excluded.source,verified=0,verified_by=NULL,updated_at=excluded.updated_at`).run(
        eid, examId, optStr(b.editionId, 'editionId', { max: 80 }), oneOf(b.kind, 'kind', ['registration_open', 'registration_close', 'exam', 'results', 'other']), date, optStr(b.label, 'label', { max: 160 }), source, now(),
      );
      db.prepare('INSERT INTO exam_event_history(event_id,old_date,new_date,source,actor_id,ts) VALUES(?,?,?,?,?,?)').run(eid, old?.date ?? null, date, source, ctx.user.id, now());
      audit(app, ctx.user, 'catalog.event.upsert', eid, { old: old?.date ?? null, new: date });
    });
    return { id: eid, verified: false };
  });
  const verify = (table, histKey) => (ctx) => {
    const row = db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(ctx.params.id);
    if (!row) throw new ApiError(404, 'not_found');
    const last = db.prepare('SELECT actor_id FROM exam_event_history WHERE event_id=? ORDER BY id DESC LIMIT 1').get(histKey(ctx.params.id));
    if (last?.actor_id === ctx.user.id) throw new ApiError(403, 'second_person_required'); // l'éditeur ne valide jamais sa propre donnée
    db.prepare(`UPDATE ${table} SET verified=1${table === 'exam_editions' ? '' : ', verified_by=?'}, updated_at=? WHERE id=?`).run(...(table === 'exam_editions' ? [now(), ctx.params.id] : [ctx.user.id, now(), ctx.params.id]));
    audit(app, ctx.user, `catalog.${table}.verify`, ctx.params.id);
    return { id: ctx.params.id, verified: true };
  };
  app.route('POST', '/v1/admin/catalog/exams/:id/verify', { perm: 'catalog.verify' }, verify('exams', (i) => `exam:${i}`));
  app.route('POST', '/v1/admin/catalog/events/:id/verify', { perm: 'catalog.verify' }, verify('exam_events', (i) => i));
  app.route('POST', '/v1/admin/catalog/editions/:id/verify', { perm: 'catalog.verify' }, verify('exam_editions', (i) => `edition:${i}`));
  app.route('GET', '/v1/admin/catalog/events/:id/history', { perm: 'cms.read' }, (ctx) => ({
    history: db.prepare('SELECT old_date, new_date, source, actor_id, ts FROM exam_event_history WHERE event_id=? ORDER BY id').all(ctx.params.id),
  }));
  app.route('GET', '/v1/admin/catalog/reports', { perm: 'moderation' }, () => ({ reports: db.prepare('SELECT * FROM catalog_reports ORDER BY created_at DESC LIMIT 200').all() }));
  app.route('POST', '/v1/admin/catalog/reports/:id', { perm: 'moderation' }, (ctx) => {
    const status = oneOf(ctx.body.status, 'status', ['open', 'fixed', 'rejected']);
    const r = db.prepare('UPDATE catalog_reports SET status=?, handled_by=? WHERE id=?').run(status, ctx.user.id, ctx.params.id);
    if (!r.changes) throw new ApiError(404, 'not_found');
    audit(app, ctx.user, 'catalog.report.handled', ctx.params.id, { status });
    return { id: ctx.params.id, status };
  });
}
