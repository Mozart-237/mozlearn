// Packs de contenu (docs/api/h.md, c1.md, docs/PACK_FORMAT.md) : manifestes, SHA-256, Range, versions, publication depuis le CMS.
import { ApiError, str, obj, oneOf, int, sha256, parse, json, id as vId } from '../util.mjs';
import { audit } from '../lib.mjs';
import { tx } from '../db.mjs';
import { Reply } from '../util.mjs';
import { validatePack } from '../packvalidate.mjs';

export function hasEntitlement(db, userId, t) {
  if (!userId) return false;
  return !!db.prepare('SELECT 1 FROM entitlements WHERE user_id=? AND revoked_at IS NULL AND (valid_until IS NULL OR valid_until>?) LIMIT 1').get(userId, t);
}

export function register(app) {
  const { db, now } = app;
  const OPT = { auth: false };

  const packOut = (p) => {
    const v = db.prepare('SELECT * FROM pack_versions WHERE pack_id=? AND version=?').get(p.id, p.current_version);
    return {
      id: p.id, scope: 'subject', scopeId: p.scope_subject, examId: p.scope_exam, title: p.title, lang: p.lang, version: p.current_version,
      sizeBytes: v.size_bytes, checksum: v.checksum, url: `/v1/packs/${p.id}`, includes: parse(p.includes, []), access: p.access,
      updatedAt: new Date(v.created_at).toISOString().slice(0, 10), priority: p.priority, stars: p.stars, reviewed: !!v.reviewed,
    };
  };
  const live = () => db.prepare('SELECT * FROM packs WHERE current_version>0 AND withdrawn=0 ORDER BY priority, title').all();

  app.route('GET', '/v1/packs', OPT, () => ({ packs: live().map(packOut) }));
  app.route('GET', '/v1/content/packs', OPT, (ctx) => ({
    packs: live().filter((p) => (!ctx.query.exam || p.scope_exam === ctx.query.exam) && (!ctx.query.lang || p.lang === ctx.query.lang)).map((p) => {
      const o = packOut(p);
      return { id: o.id, version: o.version, title: o.title, lang: o.lang, scope: { exam: o.examId ?? undefined, subject: o.scopeId }, sizeBytes: o.sizeBytes, checksum: o.checksum, reviewed: o.reviewed };
    }),
  }));

  function accessible(ctx, p) {
    if (p.withdrawn) throw new ApiError(404, 'not_found');
    if (p.access === 'premium' && !hasEntitlement(db, ctx.user?.id, now())) throw new ApiError(ctx.user ? 403 : 401, ctx.user ? 'entitlement_required' : 'unauthorized');
  }
  function resolve(ctx) {
    const p = db.prepare('SELECT * FROM packs WHERE id=?').get(ctx.params.id);
    if (!p || p.current_version === 0) throw new ApiError(404, 'not_found');
    accessible(ctx, p);
    const version = ctx.query.version || ctx.query.v ? Number(ctx.query.version ?? ctx.query.v) : p.current_version;
    const pv = db.prepare('SELECT * FROM pack_versions WHERE pack_id=? AND version=?').get(p.id, version);
    if (!pv) throw new ApiError(404, 'version_not_found');
    return { p, pv };
  }

  app.route('GET', '/v1/packs/:id/manifest', OPT, (ctx) => {
    const { pv } = resolve(ctx);
    return { ...parse(pv.manifest), checksum: pv.checksum };
  });

  app.route('GET', '/v1/packs/:id/files/*path', OPT, (ctx) => {
    const { p, pv } = resolve({ ...ctx, query: { version: ctx.query.v ?? ctx.query.version } });
    const f = db.prepare('SELECT data, size, sha256 FROM pack_files WHERE pack_id=? AND version=? AND path=?').get(p.id, pv.version, ctx.params.path);
    if (!f) throw new ApiError(404, 'not_found');
    const data = Buffer.from(f.data);
    const type = ctx.params.path.endsWith('.json') ? 'application/json' : ctx.params.path.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', ETag: `"${f.sha256}"`, 'Cache-Control': p.access === 'premium' ? 'private, max-age=0' : 'public, max-age=3600', 'X-Content-SHA256': f.sha256 };
    const range = ctx.req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      let start;
      let end;
      if (m && (m[1] !== '' || m[2] !== '')) {
        if (m[1] === '') { start = Math.max(0, f.size - Number(m[2])); end = f.size - 1; } else { start = Number(m[1]); end = m[2] === '' ? f.size - 1 : Math.min(Number(m[2]), f.size - 1); }
      }
      if (start === undefined || start >= f.size || start > end) return new Reply(416, { error: 'range_not_satisfiable' }, { 'Content-Range': `bytes */${f.size}` });
      return new Reply(206, data.subarray(start, end + 1), { ...base, 'Content-Range': `bytes ${start}-${end}/${f.size}` });
    }
    return new Reply(200, data, base);
  });

  // Contrat c1 : le JSON du pack lui-même
  app.route('GET', '/v1/content/packs/:id', OPT, (ctx) => {
    const { p, pv } = resolve(ctx);
    const main = parse(pv.manifest).main;
    const f = db.prepare('SELECT data FROM pack_files WHERE pack_id=? AND version=? AND path=?').get(p.id, pv.version, main);
    return new Reply(200, Buffer.from(f.data), { 'Content-Type': 'application/json', 'X-Content-SHA256': sha256(Buffer.from(f.data)) });
  });

  // ---- Publication d'un pack depuis les éléments PUBLIÉS du CMS (jamais d'un brouillon)
  app.route('POST', '/v1/admin/packs/publish', { perm: 'packs.publish', maxBody: 2_000_000 }, (ctx) => {
    const b = obj(ctx.body);
    const pid = str(b.id, 'id', { re: /^[a-z0-9][a-z0-9_.-]{0,63}$/ });
    const lang = oneOf(b.lang, 'lang', ['fr', 'en', 'ar', 'pt']);
    const subject = str(b.subject, 'subject', { max: 80 });
    const exam = b.exam == null ? null : str(b.exam, 'exam', { max: 80 });
    const access = oneOf(b.access ?? 'free', 'access', ['free', 'premium']);
    const items = db.prepare("SELECT * FROM cms_items WHERE published_version IS NOT NULL AND lang=? AND subject=? ORDER BY created_at").all(lang, subject);
    const picked = items.filter((i) => !exam || !i.exam || i.exam === exam);
    if (!picked.length) throw new ApiError(422, 'nothing_to_publish', { hint: 'aucun élément publié pour cette matière et cette langue' });
    const topics = new Map();
    const pack = { format: 'mozlearn-pack', schema: 1, id: pid, version: 1, lang, title: str(b.title, 'title', { max: 200 }), scope: { subject, ...(exam ? { exam } : {}) }, generated: { by: 'human' }, reviewed: 1, reviewer: 'Comité de relecture MozLearn (double relecture)', topics: [], lessons: [], flashcards: [], questions: [], mindmaps: [], annales: [] };
    const invalidLicenses = [];
    let aiModel = null;
    for (const i of picked) {
      const body = parse(db.prepare('SELECT body FROM cms_versions WHERE item_id=? AND version=?').get(i.id, i.published_version).body, {});
      const licOk = !i.license_id || db.prepare("SELECT 1 FROM licenses WHERE id=? AND (valid_until IS NULL OR valid_until>=?) AND (valid_from IS NULL OR valid_from<=?)").get(i.license_id, new Date(now()).toISOString().slice(0, 10), new Date(now()).toISOString().slice(0, 10));
      if (!licOk || (i.kind === 'annale' && !i.license_id)) { invalidLicenses.push(i.id); continue; }
      if (i.kind === 'programme') for (const t of body.topics ?? []) topics.set(t.id, { id: t.id, subject: t.subject ?? subject, name: t.name, ...(t.summary ? { summary: t.summary } : {}) });
      if (i.kind === 'lesson') {
        if (body.provenance?.model) aiModel = body.provenance.model;
        pack.lessons.push({ id: i.id, topic: body.topic, title: i.title, format: body.format ?? 'latex', body: body.body, ...(body.durationMin ? { durationMin: body.durationMin } : {}), ...(body.difficulty ? { difficulty: body.difficulty } : {}), ...(body.provenance ? { provenance: body.provenance } : {}) });
      }
      if (i.kind === 'qcm') pack.questions.push({ ...body, id: i.id });
      if (i.kind === 'annale') pack.annales.push({ ...body, id: i.id });
    }
    if (invalidLicenses.length) throw new ApiError(409, 'license_invalid', { items: invalidLicenses });
    for (const k of ['lessons', 'questions']) for (const x of pack[k]) if (x.topic && !topics.has(x.topic)) topics.set(x.topic, { id: x.topic, subject, name: x.topic });
    pack.topics = [...topics.values()];
    if (aiModel) pack.generated = { by: 'ai', model: aiModel };
    const prev = db.prepare('SELECT current_version FROM packs WHERE id=?').get(pid)?.current_version ?? 0;
    pack.version = prev + 1;
    for (const k of ['flashcards', 'mindmaps']) if (!pack[k].length) delete pack[k];
    if (!pack.annales.length) delete pack.annales;
    const v = validatePack(pack);
    if (v.errors.length) throw new ApiError(422, 'validation_failed', { errors: v.errors });
    const data = Buffer.from(json(pack));
    const fileHash = sha256(data);
    const manifest = { id: pid, version: pack.version, main: 'pack.json', files: [{ path: 'pack.json', size: data.length, sha256: fileHash }] };
    const checksum = sha256(manifest.files.map((f) => f.sha256).join(''));
    const includes = ['lessons', 'qcm', 'annales'].filter((k) => (k === 'qcm' ? pack.questions : pack[k])?.length);
    tx(db, () => {
      db.prepare(`INSERT INTO packs(id,title,lang,scope_subject,scope_exam,access,includes,current_version,priority,stars,withdrawn,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,0,?)
        ON CONFLICT(id) DO UPDATE SET title=excluded.title,access=excluded.access,includes=excluded.includes,current_version=excluded.current_version,priority=excluded.priority,stars=excluded.stars,withdrawn=0,updated_at=excluded.updated_at`).run(
        pid, pack.title, lang, subject, exam, access, json(includes), pack.version, int(b.priority ?? 100, 'priority', { min: 0, max: 1000 }), int(b.stars ?? 3, 'stars', { min: 1, max: 5 }), now(),
      );
      db.prepare('INSERT INTO pack_versions(pack_id,version,checksum,size_bytes,manifest,reviewed,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').run(pid, pack.version, checksum, data.length, json(manifest), 1, ctx.user.id, now());
      db.prepare('INSERT INTO pack_files(pack_id,version,path,data,size,sha256) VALUES(?,?,?,?,?,?)').run(pid, pack.version, 'pack.json', data, data.length, fileHash);
      audit(app, ctx.user, 'pack.publish', pid, { version: pack.version, items: picked.length });
    });
    return { id: pid, version: pack.version, checksum, sizeBytes: data.length, items: picked.length, warnings: v.warnings };
  });

  app.route('GET', '/v1/admin/packs', { perm: 'cms.read' }, () => ({
    packs: db.prepare('SELECT * FROM packs ORDER BY updated_at DESC').all().map((p) => ({ id: p.id, title: p.title, lang: p.lang, subject: p.scope_subject, exam: p.scope_exam, access: p.access, version: p.current_version, withdrawn: !!p.withdrawn, updatedAt: p.updated_at })),
  }));
  app.route('POST', '/v1/admin/packs/:id/withdraw', { perm: 'packs.publish' }, (ctx) => {
    const r = db.prepare('UPDATE packs SET withdrawn=?, updated_at=? WHERE id=?').run(ctx.body.withdrawn === false ? 0 : 1, now(), ctx.params.id);
    if (!r.changes) throw new ApiError(404, 'not_found');
    audit(app, ctx.user, 'pack.withdraw', ctx.params.id);
    return { id: ctx.params.id, withdrawn: ctx.body.withdrawn !== false };
  });
}
