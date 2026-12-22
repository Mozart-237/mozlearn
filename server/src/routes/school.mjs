// École et parents (docs/api/g3.md) : classes, devoirs, agrégats réels, rôles.
import { randomBytes } from 'node:crypto';
import { ApiError, str, optStr, oneOf, obj, arr, int, num, bool, id as vId, uid } from '../util.mjs';
import { requireGuardianIfMinor } from '../lib.mjs';
import { tx } from '../db.mjs';

export function register(app) {
  const { db, now } = app;
  const newCode = () => randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
  const teacherOf = (classId, userId) => db.prepare("SELECT 1 FROM class_members WHERE class_id=? AND user_id=? AND role='teacher'").get(classId, userId);

  app.route('POST', '/v1/school/classes', (ctx) => {
    // Créer une classe = rôle enseignant : adulte uniquement, âge connu
    if (ctx.user.birthYear == null) throw new ApiError(403, 'age_required');
    if (ctx.user.isMinor) throw new ApiError(403, 'adult_required');
    const items = arr(ctx.body.items, 'items', { min: 1, max: 10 });
    const accepted = [];
    const codes = {};
    for (const raw of items) {
      const o = obj(raw, 'item');
      const cid = vId(o.id);
      if (db.prepare('SELECT 1 FROM classes WHERE id=?').get(cid)) {
        if (teacherOf(cid, ctx.user.id)) accepted.push(cid);
        continue;
      }
      const code = newCode(); // le serveur remplace toujours le code proposé
      tx(db, () => {
        db.prepare('INSERT INTO classes(id,owner_id,name,level,code,created_at) VALUES(?,?,?,?,?,?)').run(cid, ctx.user.id, str(o.name, 'name', { max: 100 }), optStr(o.level, 'level', { max: 40 }), code, now());
        db.prepare("INSERT INTO class_members(class_id,user_id,role,joined_at) VALUES(?,?,'teacher',?)").run(cid, ctx.user.id, now());
      });
      accepted.push(cid);
      codes[cid] = code;
    }
    return { simulated: false, accepted, codes };
  });
  app.route('GET', '/v1/school/classes', (ctx) => ({
    classes: db.prepare('SELECT c.id, c.name, c.level, m.role, CASE WHEN m.role=\'teacher\' THEN c.code END code FROM classes c JOIN class_members m ON m.class_id=c.id WHERE m.user_id=?').all(ctx.user.id),
  }));
  app.route('POST', '/v1/school/assignments', (ctx) => {
    const items = arr(ctx.body.items, 'items', { min: 1, max: 20 });
    const accepted = [];
    for (const raw of items) {
      const o = obj(raw, 'item');
      const aid = vId(o.id);
      const cid = vId(o.classId, 'classId');
      if (!teacherOf(cid, ctx.user.id)) throw new ApiError(403, 'forbidden');
      if (!db.prepare('SELECT 1 FROM assignments WHERE id=?').get(aid)) {
        db.prepare('INSERT INTO assignments(id,class_id,title,kind,ref_id,due_at,created_at) VALUES(?,?,?,?,?,?,?)').run(aid, cid, str(o.title, 'title', { max: 200 }), oneOf(o.kind, 'kind', ['lesson', 'exercise', 'test', 'other']), optStr(o.refId, 'refId', { max: 80 }), o.dueAt == null ? null : int(o.dueAt, 'dueAt', { min: 0 }), now());
      }
      accepted.push(aid);
    }
    return { simulated: false, accepted };
  });
  const join = (ctx) => {
    requireGuardianIfMinor(ctx.user); // un élève mineur rejoint une classe seulement avec accord parental vérifié
    const code = str(ctx.body.code, 'code', { max: 12 }).toUpperCase();
    const c = db.prepare('SELECT * FROM classes WHERE code=?').get(code);
    if (!c) return null;
    db.prepare("INSERT OR IGNORE INTO class_members(class_id,user_id,role,joined_at) VALUES(?,?,'student',?)").run(c.id, ctx.user.id, now());
    return c;
  };
  app.route('POST', '/v1/school/join', { limit: 'auth' }, (ctx) => {
    const c = join(ctx);
    return { simulated: false, status: c ? 'joined' : 'unknown_code' };
  });
  app.route('POST', '/v1/identity/institutions/join', { limit: 'auth' }, (ctx) => {
    const c = join(ctx);
    if (!c) throw new ApiError(404, 'not_found');
    return { institutionId: c.id, name: c.name, role: 'student' };
  });
  app.route('POST', '/v1/school/assignments/:id/progress', (ctx) => {
    const a = db.prepare("SELECT a.id FROM assignments a JOIN class_members m ON m.class_id=a.class_id AND m.user_id=? AND m.role='student' WHERE a.id=?").get(ctx.user.id, ctx.params.id);
    if (!a) throw new ApiError(404, 'not_found');
    const percent = num(ctx.body.percent, 'percent', { min: 0, max: 100 });
    db.prepare('INSERT INTO assignment_progress(assignment_id,user_id,percent,done,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(assignment_id,user_id) DO UPDATE SET percent=MAX(percent,excluded.percent), done=MAX(done,excluded.done), updated_at=excluded.updated_at').run(a.id, ctx.user.id, percent, bool(ctx.body.done ?? percent >= 100, 'done') ? 1 : 0, now());
  });
  // Agrégats calculés depuis les données réelles : avgPercent = null tant que personne n'a de progression
  app.route('GET', '/v1/school/classes/:id/aggregates', (ctx) => {
    if (!teacherOf(ctx.params.id, ctx.user.id)) throw new ApiError(403, 'forbidden');
    const students = db.prepare("SELECT COUNT(*) n FROM class_members WHERE class_id=? AND role='student'").get(ctx.params.id).n;
    const stats = db.prepare('SELECT id FROM assignments WHERE class_id=?').all(ctx.params.id).map((a) => {
      const r = db.prepare("SELECT COUNT(*) n, SUM(done) d, AVG(percent) p FROM assignment_progress ap JOIN class_members m ON m.user_id=ap.user_id AND m.class_id=? AND m.role='student' WHERE ap.assignment_id=?").get(ctx.params.id, a.id);
      return { assignmentId: a.id, memberCount: students, doneCount: r.d ?? 0, avgPercent: r.n ? Math.round(r.p * 10) / 10 : null };
    });
    const all = db.prepare("SELECT COUNT(*) n, AVG(percent) p FROM assignment_progress ap JOIN assignments a ON a.id=ap.assignment_id AND a.class_id=? JOIN class_members m ON m.user_id=ap.user_id AND m.class_id=? AND m.role='student'").get(ctx.params.id, ctx.params.id);
    return { simulated: false, stats: [{ assignmentId: '', memberCount: students, doneCount: 0, avgPercent: all.n ? Math.round(all.p * 10) / 10 : null }, ...stats] };
  });
  // Espace parents : un parent lié (accord vérifié) voit la progression de ses enfants, rien d'autre
  app.route('GET', '/v1/parents/children/:linkId/progress', (ctx) => {
    const l = db.prepare("SELECT * FROM guardian_links WHERE id=? AND guardian_user_id=? AND status='verified'").get(ctx.params.linkId, ctx.user.id);
    if (!l) throw new ApiError(404, 'not_found');
    return { progress: db.prepare("SELECT c.name class, a.title, ap.percent, ap.done FROM class_members m JOIN classes c ON c.id=m.class_id JOIN assignments a ON a.class_id=c.id LEFT JOIN assignment_progress ap ON ap.assignment_id=a.id AND ap.user_id=m.user_id WHERE m.user_id=? AND m.role='student'").all(l.child_id) };
  });
}
