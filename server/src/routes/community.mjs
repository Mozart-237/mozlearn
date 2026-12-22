// Communauté et tutorat (docs/api/g1.md, g2.md). Modération automatique + humaine ; statut « vérifié » décidé UNIQUEMENT côté serveur.
import { ApiError, str, optStr, oneOf, obj, arr, int, num, id as vId, uid, parse, json, sha256 } from '../util.mjs';
import { requireGuardianIfMinor, audit, abuse } from '../lib.mjs';
import { tx } from '../db.mjs';

const REPORTS_TO_HIDE = 3;
const ESCALATE_REASONS = ['minor', 'scam', 'personal'];

export function register(app) {
  const { db, cfg, now } = app;
  const words = (process.env.MODERATION_WORDS ?? '').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean);
  const pseudonym = (userId) => 'Membre-' + sha256(cfg.otpPepper + userId).slice(0, 6); // jamais le nom ni l'e-mail

  /** Modération automatique : retient (pending) tout ce qui contient coordonnées, lien ou mot interdit. */
  function autoModerate(text) {
    const flags = [];
    if (/https?:\/\/|www\./i.test(text)) flags.push('link');
    if (/\+?\d[\d\s.-]{7,}\d/.test(text)) flags.push('phone_number');
    if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text)) flags.push('email');
    const lower = text.toLowerCase();
    if (words.some((w) => lower.includes(w))) flags.push('banned_word');
    return flags;
  }

  // Les lots de l'application envoient {items:[...]} et reçoivent {simulated:false, accepted:[id], rejected:[id]}
  function batch(ctx, max, fn) {
    const items = arr(ctx.body.items, 'items', { min: 1, max });
    const accepted = [];
    const rejected = [];
    for (const raw of items) {
      let itemId = null;
      try {
        const o = obj(raw, 'item');
        itemId = vId(o.id);
        (fn(o, itemId) ? accepted : rejected).push(itemId);
      } catch (e) {
        if (!(e instanceof ApiError) || e.status >= 500) throw e;
        if (e.code === 'guardian_consent_required' || e.code === 'age_required') throw e;
        rejected.push(itemId ?? '?');
      }
    }
    return { simulated: false, accepted, rejected };
  }

  app.route('POST', '/v1/community/posts', (ctx) => {
    requireGuardianIfMinor(ctx.user);
    return batch(ctx, 20, (o, itemId) => {
      if (db.prepare('SELECT 1 FROM posts WHERE id=? AND user_id=?').get(itemId, ctx.user.id)) return true; // idempotent
      if (db.prepare('SELECT 1 FROM posts WHERE id=?').get(itemId)) return false;
      if (db.prepare('SELECT COUNT(*) n FROM posts WHERE user_id=? AND created_at>?').get(ctx.user.id, now() - 3600000).n >= 30) return false;
      const kind = oneOf(o.kind, 'kind', ['post', 'question', 'answer']);
      const body = str(o.body, 'body', { max: 4000 });
      const title = optStr(o.title, 'title', { max: 200 });
      const parent = o.parent ? vId(o.parent, 'parent') : null;
      if (kind === 'answer' && !parent) return false;
      const flags = autoModerate(`${title ?? ''} ${body}`);
      db.prepare('INSERT INTO posts(id,user_id,kind,group_id,parent,title,body,status,flags,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(
        itemId, ctx.user.id, kind, o.group ? vId(o.group, 'group') : null, parent, title, body, flags.length ? 'pending' : 'visible', json(flags), now(),
      );
      return true;
    });
  });

  app.route('POST', '/v1/community/reports', (ctx) =>
    batch(ctx, 20, (o, itemId) => {
      if (db.prepare('SELECT 1 FROM community_reports WHERE id=?').get(itemId)) return true;
      const kind = oneOf(o.kind, 'kind', ['post', 'pseudonym']);
      const reason = oneOf(o.reason, 'reason', ['spam', 'insult', 'personal', 'scam', 'minor', 'other']);
      const target = vId(o.target, 'target');
      const escalated = ESCALATE_REASONS.includes(reason) ? 1 : 0;
      db.prepare('INSERT INTO community_reports(id,user_id,kind,target,reason,note,escalated,created_at) VALUES(?,?,?,?,?,?,?,?)').run(itemId, ctx.user.id, kind, target, reason, optStr(o.note, 'note', { max: 500 }), escalated, now());
      if (kind === 'post') {
        const distinct = db.prepare("SELECT COUNT(DISTINCT user_id) n FROM community_reports WHERE kind='post' AND target=?").get(target).n;
        // Signalement grave ou 3 signalements distincts : masqué immédiatement, en attente d'un humain
        if (escalated || distinct >= REPORTS_TO_HIDE) db.prepare("UPDATE posts SET status='hidden' WHERE id=? AND status='visible'").run(target);
      }
      return true;
    }),
  );

  app.route('GET', '/v1/community/feed', (ctx) => {
    const since = Number(ctx.query.since ?? 0) || 0;
    const rows = ctx.query.group
      ? db.prepare("SELECT * FROM posts WHERE status='visible' AND created_at>? AND group_id=? ORDER BY created_at DESC LIMIT 100").all(since, ctx.query.group)
      : db.prepare("SELECT * FROM posts WHERE status='visible' AND created_at>? ORDER BY created_at DESC LIMIT 100").all(since);
    return { simulated: false, posts: rows.map((p) => ({ id: p.id, kind: p.kind, group: p.group_id, parent: p.parent, author: pseudonym(p.user_id), title: p.title, body: p.body, at: p.created_at })) };
  });

  // ---- Tutorat
  const tutorOut = (t) => {
    const r = db.prepare('SELECT AVG(rating) a, COUNT(*) n FROM tutor_reviews WHERE tutor_id=?').get(t.id);
    return { id: t.id, pseudonym: t.pseudonym, subjects: parse(t.subjects, []), bio: t.bio, rateAmount: t.rate_amount, rateCurrency: t.rate_currency, verification: t.verification, ratingAvg: r.n ? Math.round(r.a * 10) / 10 : null, ratingCount: r.n };
  };
  app.route('GET', '/v1/tutoring/tutors', (ctx) => {
    const rows = db.prepare('SELECT * FROM tutors ORDER BY created_at').all().map(tutorOut);
    return { simulated: false, tutors: rows.filter((t) => !ctx.query.subject || t.subjects.includes(ctx.query.subject)) };
  });
  // Candidature : toujours « unverified ». Réservé aux adultes (âge connu) ; la vérification est une décision de modération.
  app.route('POST', '/v1/tutoring/tutors/apply', (ctx) => {
    const u = ctx.user;
    if (u.birthYear == null) throw new ApiError(403, 'age_required');
    if (u.isMinor) throw new ApiError(403, 'adult_required');
    const b = obj(ctx.body);
    const tid = uid('tu_');
    try {
      db.prepare('INSERT INTO tutors(id,user_id,pseudonym,subjects,bio,rate_amount,rate_currency,created_at) VALUES(?,?,?,?,?,?,?,?)').run(
        tid, u.id, str(b.pseudonym, 'pseudonym', { min: 3, max: 30 }), json(arr(b.subjects, 'subjects', { min: 1, max: 10 }).map((s) => str(s, 'subjects', { max: 60 }))), optStr(b.bio, 'bio', { max: 600 }),
        b.rateAmount == null ? null : num(b.rateAmount, 'rateAmount', { min: 0 }), b.rateAmount == null ? null : str(b.rateCurrency, 'rateCurrency', { re: /^[A-Z]{3}$/ }), now(),
      );
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(409, 'already_applied');
    }
    return { id: tid, verification: 'unverified' };
  });
  app.route('POST', '/v1/admin/tutors/:id/verification', { perm: 'tutors.verify' }, (ctx) => {
    const verification = oneOf(ctx.body.verification, 'verification', ['verified', 'unverified']);
    const t = db.prepare('SELECT * FROM tutors WHERE id=?').get(ctx.params.id);
    if (!t) throw new ApiError(404, 'not_found');
    if (verification === 'verified' && t.user_id === ctx.user.id) throw new ApiError(403, 'second_person_required');
    db.prepare('UPDATE tutors SET verification=?, verified_by=? WHERE id=?').run(verification, verification === 'verified' ? ctx.user.id : null, t.id);
    audit(app, ctx.user, 'tutor.verification', t.id, { verification, note: optStr(ctx.body.note, 'note', { max: 300 }) });
    return { id: t.id, verification };
  });
  app.route('GET', '/v1/admin/tutors', { perm: 'tutors.verify' }, () => ({ tutors: db.prepare('SELECT * FROM tutors ORDER BY created_at DESC').all().map(tutorOut) }));

  app.route('POST', '/v1/tutoring/bookings', (ctx) => {
    requireGuardianIfMinor(ctx.user);
    return batch(ctx, 10, (o, itemId) => {
      if (db.prepare('SELECT 1 FROM bookings WHERE id=?').get(itemId)) return !!db.prepare('SELECT 1 FROM bookings WHERE id=? AND user_id=?').get(itemId, ctx.user.id);
      const tutor = db.prepare('SELECT * FROM tutors WHERE id=?').get(vId(o.tutor, 'tutor'));
      if (!tutor || tutor.user_id === ctx.user.id) return false;
      db.prepare('INSERT INTO bookings(id,tutor_id,user_id,subject,start_at,duration_min,trial,created_at) VALUES(?,?,?,?,?,?,?,?)').run(
        itemId, tutor.id, ctx.user.id, optStr(o.subject, 'subject', { max: 60 }), int(o.startAt, 'startAt', { min: now() - 60000 }), int(o.durationMin, 'durationMin', { min: 15, max: 240 }), o.trial ? 1 : 0, now(),
      );
      return true;
    });
  });
  // Le tuteur confirme/refuse/termine ; l'élève peut annuler. Seul « completed » (posé par le tuteur) ouvre le droit à un avis.
  app.route('POST', '/v1/tutoring/bookings/:id/status', (ctx) => {
    const bk = db.prepare('SELECT b.*, t.user_id tutor_user FROM bookings b JOIN tutors t ON t.id=b.tutor_id WHERE b.id=?').get(ctx.params.id);
    if (!bk) throw new ApiError(404, 'not_found');
    const status = oneOf(ctx.body.status, 'status', ['confirmed', 'declined', 'completed', 'cancelled']);
    const isTutor = bk.tutor_user === ctx.user.id;
    if (!(isTutor || (bk.user_id === ctx.user.id && status === 'cancelled'))) throw new ApiError(403, 'forbidden');
    if (status === 'completed' && (bk.status !== 'confirmed' || bk.start_at > now())) throw new ApiError(409, 'bad_state');
    db.prepare('UPDATE bookings SET status=? WHERE id=?').run(status, bk.id);
    return { id: bk.id, status };
  });
  app.route('GET', '/v1/tutoring/bookings', (ctx) => ({
    bookings: db.prepare('SELECT b.id, b.tutor_id tutor, b.subject, b.start_at startAt, b.duration_min durationMin, b.trial, b.status FROM bookings b LEFT JOIN tutors t ON t.id=b.tutor_id WHERE b.user_id=? OR t.user_id=? ORDER BY b.start_at DESC LIMIT 100').all(ctx.user.id, ctx.user.id),
  }));
  app.route('POST', '/v1/tutoring/reviews', (ctx) => batch(ctx, 10, (o, itemId) => {
    const bk = db.prepare("SELECT * FROM bookings WHERE id=? AND user_id=? AND status='completed'").get(vId(o.booking, 'booking'), ctx.user.id); // séance réellement terminée
    if (!bk || bk.tutor_id !== o.tutor) return false;
    if (db.prepare('SELECT 1 FROM tutor_reviews WHERE booking_id=?').get(bk.id)) return false;
    db.prepare('INSERT INTO tutor_reviews(id,tutor_id,booking_id,user_id,rating,comment,created_at) VALUES(?,?,?,?,?,?,?)').run(itemId, bk.tutor_id, bk.id, ctx.user.id, int(o.rating, 'rating', { min: 1, max: 5 }), optStr(o.comment, 'comment', { max: 600 }), now());
    return true;
  }));
  app.route('POST', '/v1/tutoring/messages', (ctx) => {
    requireGuardianIfMinor(ctx.user); // refus si mineur sans accord parental
    return batch(ctx, 10, (o, itemId) => {
      if (db.prepare('SELECT 1 FROM tutor_messages WHERE id=?').get(itemId)) return true;
      const tutor = db.prepare('SELECT id FROM tutors WHERE id=?').get(vId(o.tutor, 'tutor'));
      if (!tutor) return false;
      const body = str(o.body, 'body', { max: 2000 });
      db.prepare('INSERT INTO tutor_messages(id,tutor_id,user_id,body,status,created_at) VALUES(?,?,?,?,?,?)').run(itemId, tutor.id, ctx.user.id, body, autoModerate(body).length ? 'held' : 'delivered', now());
      return true;
    });
  });
  app.route('POST', '/v1/tutoring/mentorships', (ctx) => {
    requireGuardianIfMinor(ctx.user);
    return batch(ctx, 5, (o, itemId) => {
      if (db.prepare('SELECT 1 FROM mentorships WHERE id=?').get(itemId)) return true;
      const role = oneOf(o.role, 'role', ['mentee', 'mentor']);
      if (role === 'mentor' && ctx.user.isMinor) return false; // un mineur n'est jamais mentor
      const exam = optStr(o.exam, 'exam', { max: 80 });
      const subject = optStr(o.subject, 'subject', { max: 80 });
      tx(db, () => {
        db.prepare('INSERT INTO mentorships(id,user_id,role,exam,subject,note,created_at) VALUES(?,?,?,?,?,?,?)').run(itemId, ctx.user.id, role, exam, subject, optStr(o.note, 'note', { max: 300 }), now());
        const other = db.prepare("SELECT id FROM mentorships WHERE status='open' AND role=? AND IFNULL(exam,'')=IFNULL(?,'') AND IFNULL(subject,'')=IFNULL(?,'') AND user_id<>? ORDER BY created_at LIMIT 1").get(role === 'mentee' ? 'mentor' : 'mentee', exam, subject, ctx.user.id);
        if (other) db.prepare("UPDATE mentorships SET status='matched' WHERE id IN (?,?)").run(itemId, other.id);
      });
      return true;
    });
  });
  app.route('GET', '/v1/tutoring/mentorships', (ctx) => ({ mentorships: db.prepare('SELECT id, role, exam, subject, status FROM mentorships WHERE user_id=?').all(ctx.user.id) }));
  app.route('GET', '/v1/tutoring/classroom/status', () => ({ available: false, simulated: false })); // pas de service temps réel dans l'implémentation de référence
}
