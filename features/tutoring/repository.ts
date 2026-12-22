import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { enqueueChange } from '../../sync/queue';
import { getProfile, rateWait, recordAction, safetyState, requireUser } from '../community/repository';
import { checkContent } from '../community/safety';
import type { PushEntity, RemoteTutor, TutoringTransport } from './transport';

export { requireUser };
export type TDenied = { ok: false; reason: 'no_pseudonym' | 'no_rules' | 'minor_guardian' | 'minor_mentor' | 'rate_limited' | 'content' | 'invalid' | 'past' | 'overlap' | 'no_tutor' | 'not_completed' | 'no_booking' | 'duplicate'; flags?: string[]; waitMs?: number };
const minutes = (m: number) => m * 60_000;

// ---------- Annuaire (cache du serveur) ----------
export type Tutor = { id: string; pseudonym: string; subjects: string[]; bio: string; rateAmount: number | null; rateCurrency: string | null; verification: 'unverified' | 'verified'; ratingAvg: number | null; ratingCount: number | null };
/** `simulated` = réponse d'un Mock : aucune vérification n'est jamais retenue (forcée à unverified). */
export async function cacheTutors(db: SQLiteDatabase, tutors: RemoteTutor[], simulated: boolean, now: number = Date.now()): Promise<number> {
  for (const t of tutors) {
    const v = !simulated && t.verification === 'verified' ? 'verified' : 'unverified';
    await db.runAsync(
      `INSERT INTO g2_tutors (id, pseudonym, subjects, bio, rate_amount, rate_currency, verification, rating_avg, rating_count, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET pseudonym = excluded.pseudonym, subjects = excluded.subjects, bio = excluded.bio, rate_amount = excluded.rate_amount, rate_currency = excluded.rate_currency,
         verification = excluded.verification, rating_avg = excluded.rating_avg, rating_count = excluded.rating_count, updated_at = excluded.updated_at`,
      [t.id, t.pseudonym, JSON.stringify(t.subjects ?? []), t.bio, t.rateAmount, t.rateCurrency, v, t.ratingAvg, t.ratingCount, now]);
  }
  return tutors.length;
}
type TutorRow = { id: string; pseudonym: string; subjects: string; bio: string | null; rate_amount: number | null; rate_currency: string | null; verification: 'unverified' | 'verified'; rating_avg: number | null; rating_count: number | null };
const toTutor = (r: TutorRow): Tutor => ({ id: r.id, pseudonym: r.pseudonym, subjects: JSON.parse(r.subjects) as string[], bio: r.bio ?? '', rateAmount: r.rate_amount, rateCurrency: r.rate_currency, verification: r.verification, ratingAvg: r.rating_avg, ratingCount: r.rating_count });
export async function listTutors(db: SQLiteDatabase, subject?: string): Promise<Tutor[]> {
  const rows = await db.getAllAsync<TutorRow>('SELECT * FROM g2_tutors ORDER BY verification DESC, pseudonym');
  const all = rows.map(toTutor);
  const s = subject?.trim().toLowerCase();
  return s ? all.filter((t) => t.subjects.some((x) => x.toLowerCase().includes(s))) : all;
}
export async function getTutor(db: SQLiteDatabase, id: string): Promise<Tutor | null> {
  const r = await db.getFirstAsync<TutorRow>('SELECT * FROM g2_tutors WHERE id = ?', [id]);
  return r ? toTutor(r) : null;
}
/** Prix affichable : jamais inventé ; null = « Non communiqué ». */
export const formatRate = (t: Pick<Tutor, 'rateAmount' | 'rateCurrency'>): string | null => (t.rateAmount != null && t.rateCurrency ? `${t.rateAmount} ${t.rateCurrency}` : null);

async function gate(db: SQLiteDatabase, userId: string, now: number): Promise<TDenied | null> {
  const p = await getProfile(db, userId);
  if (!p) return { ok: false, reason: 'no_pseudonym' };
  if (!p.rulesAccepted) return { ok: false, reason: 'no_rules' };
  const s = await safetyState(db, userId, now);
  if (s.minor && s.guardian !== 'verified') return { ok: false, reason: 'minor_guardian' };
  return null;
}

// ---------- Réservations (calendrier local) ----------
export type Booking = { id: string; tutorId: string; tutor: string; subject: string; startAt: number; durationMin: number; trial: boolean; status: 'requested' | 'confirmed' | 'cancelled' | 'completed' };
type BookingRow = { id: string; tutor_id: string; tutor_pseudonym: string; subject: string; start_at: number; duration_min: number; trial: number; status: Booking['status'] };
const toBooking = (r: BookingRow): Booking => ({ id: r.id, tutorId: r.tutor_id, tutor: r.tutor_pseudonym, subject: r.subject, startAt: r.start_at, durationMin: r.duration_min, trial: r.trial === 1, status: r.status });

export type BookingInput = { tutorId: string; subject: string; startAt: number; durationMin: number; trial?: boolean };
export async function requestBooking(db: SQLiteDatabase, userId: string, i: BookingInput, now: number = Date.now()): Promise<{ ok: true; id: string } | TDenied> {
  const denied = await gate(db, userId, now); if (denied) return denied;
  const tutor = await getTutor(db, i.tutorId); if (!tutor) return { ok: false, reason: 'no_tutor' };
  if (!Number.isFinite(i.startAt) || i.durationMin < 15 || i.durationMin > 180 || !i.subject.trim()) return { ok: false, reason: 'invalid' };
  if (i.startAt <= now) return { ok: false, reason: 'past' };
  const end = i.startAt + minutes(i.durationMin);
  const clash = await db.getFirstAsync(
    "SELECT id FROM g2_bookings WHERE user_id = ? AND status IN ('requested','confirmed') AND start_at < ? AND start_at + duration_min * 60000 > ?", [userId, end, i.startAt]);
  if (clash) return { ok: false, reason: 'overlap' };
  const wait = await rateWait(db, userId, 'booking', now); if (wait > 0) return { ok: false, reason: 'rate_limited', waitMs: wait };
  const id = newId('g2b');
  await db.withTransactionAsync(async () => {
    await db.runAsync("INSERT INTO g2_bookings (id, user_id, tutor_id, tutor_pseudonym, subject, start_at, duration_min, trial, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'requested', ?, ?)",
      [id, userId, tutor.id, tutor.pseudonym, i.subject.trim(), i.startAt, i.durationMin, i.trial ? 1 : 0, now, now]);
    await recordAction(db, userId, 'booking', now);
    await enqueueChange(db, 'g2_booking', id, 'upsert', { id, tutor: tutor.id, subject: i.subject.trim(), startAt: i.startAt, durationMin: i.durationMin, trial: !!i.trial }, now);
  });
  return { ok: true, id };
}
export async function listBookings(db: SQLiteDatabase, userId: string): Promise<Booking[]> {
  return (await db.getAllAsync<BookingRow>('SELECT * FROM g2_bookings WHERE user_id = ? ORDER BY start_at', [userId])).map(toBooking);
}
export async function cancelBooking(db: SQLiteDatabase, userId: string, id: string, now: number = Date.now()): Promise<boolean> {
  const r = await db.runAsync("UPDATE g2_bookings SET status = 'cancelled', updated_at = ? WHERE id = ? AND user_id = ? AND status IN ('requested','confirmed')", [now, id, userId]);
  if (r.changes) await enqueueChange(db, 'g2_booking', id, 'upsert', { id, status: 'cancelled' }, now);
  return r.changes > 0;
}
/** Seul le serveur confirme une séance (le tuteur a accepté). Appelé avec la réponse d'un transport non simulé. */
export async function applyServerBookingStatus(db: SQLiteDatabase, id: string, status: 'confirmed' | 'cancelled', now: number = Date.now()): Promise<void> {
  await db.runAsync("UPDATE g2_bookings SET status = ?, updated_at = ? WHERE id = ? AND status IN ('requested','confirmed')", [status, now, id]);
}
/** La personne déclare la séance terminée : seulement si elle a été confirmée et que l'heure de fin est passée. */
export async function markCompleted(db: SQLiteDatabase, userId: string, id: string, now: number = Date.now()): Promise<boolean> {
  const r = await db.runAsync("UPDATE g2_bookings SET status = 'completed', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'confirmed' AND start_at + duration_min * 60000 <= ?", [now, id, userId, now]);
  return r.changes > 0;
}

// ---------- Avis ----------
export async function addReview(db: SQLiteDatabase, userId: string, bookingId: string, rating: number, comment: string, now: number = Date.now()): Promise<{ ok: true; id: string } | TDenied> {
  const b = await db.getFirstAsync<BookingRow>("SELECT * FROM g2_bookings WHERE id = ? AND user_id = ?", [bookingId, userId]);
  if (!b || b.status !== 'completed') return { ok: false, reason: 'not_completed' };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, reason: 'invalid' };
  if (await db.getFirstAsync('SELECT id FROM g2_reviews WHERE booking_id = ?', [bookingId])) return { ok: false, reason: 'duplicate' };
  const wait = await rateWait(db, userId, 'review', now); if (wait > 0) return { ok: false, reason: 'rate_limited', waitMs: wait };
  const text = comment.trim();
  if (text) { const c = checkContent(text, { maxLen: 500 }); if (!c.ok) return { ok: false, reason: 'content', flags: c.hard }; }
  const id = newId('g2r');
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO g2_reviews (id, user_id, tutor_id, booking_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, userId, b.tutor_id, bookingId, rating, text || null, now]);
    await recordAction(db, userId, 'review', now);
    await enqueueChange(db, 'g2_review', id, 'upsert', { id, tutor: b.tutor_id, booking: bookingId, rating, comment: text || null }, now);
  });
  return { ok: true, id };
}
export const listMyReviews = (db: SQLiteDatabase, userId: string) => db.getAllAsync<{ id: string; tutor_id: string; rating: number; comment: string | null; status: 'queued' | 'sent' }>('SELECT id, tutor_id, rating, comment, status FROM g2_reviews WHERE user_id = ? ORDER BY created_at DESC', [userId]);

// ---------- Messagerie ----------
export type TMessage = { id: string; direction: 'out' | 'in'; body: string; status: 'queued' | 'sent'; createdAt: number };
/** Uniquement avec un tuteur auprès duquel une séance non annulée est demandée ; pas de pièce jointe (voir docs/integration/g2.md). */
export async function sendTutorMessage(db: SQLiteDatabase, userId: string, tutorId: string, body: string, now: number = Date.now()): Promise<{ ok: true; id: string } | TDenied> {
  const denied = await gate(db, userId, now); if (denied) return denied;
  const link = await db.getFirstAsync("SELECT id FROM g2_bookings WHERE user_id = ? AND tutor_id = ? AND status <> 'cancelled'", [userId, tutorId]);
  if (!link) return { ok: false, reason: 'no_booking' };
  const s = await safetyState(db, userId, now);
  const c = checkContent(body, { minor: s.minor });
  if (!c.ok) return { ok: false, reason: 'content', flags: c.hard };
  const wait = await rateWait(db, userId, 'dm', now); if (wait > 0) return { ok: false, reason: 'rate_limited', waitMs: wait };
  const id = newId('g2m');
  await db.withTransactionAsync(async () => {
    await db.runAsync("INSERT INTO g2_messages (id, user_id, tutor_id, direction, body, created_at) VALUES (?, ?, ?, 'out', ?, ?)", [id, userId, tutorId, body.trim(), now]);
    await recordAction(db, userId, 'dm', now);
    await enqueueChange(db, 'g2_message', id, 'upsert', { id, tutor: tutorId, body: body.trim(), at: now }, now);
  });
  return { ok: true, id };
}
export async function listTutorMessages(db: SQLiteDatabase, userId: string, tutorId: string): Promise<TMessage[]> {
  const rows = await db.getAllAsync<{ id: string; direction: 'out' | 'in'; body: string; status: 'queued' | 'sent'; created_at: number }>('SELECT id, direction, body, status, created_at FROM g2_messages WHERE user_id = ? AND tutor_id = ? ORDER BY created_at', [userId, tutorId]);
  return rows.map((r) => ({ id: r.id, direction: r.direction, body: r.body, status: r.status, createdAt: r.created_at }));
}

// ---------- Classe virtuelle (interface seulement, pas de WebRTC) ----------
export type ClassMode = 'audio_only' | 'text_only' | 'video_low';
export const CLASS_MODES: ClassMode[] = ['audio_only', 'text_only', 'video_low'];
export async function getClassMode(db: SQLiteDatabase, userId: string): Promise<ClassMode> {
  return (await db.getFirstAsync<{ mode: ClassMode }>('SELECT mode FROM g2_class_prefs WHERE user_id = ?', [userId]))?.mode ?? 'audio_only';
}
export async function setClassMode(db: SQLiteDatabase, userId: string, mode: ClassMode, now: number = Date.now()): Promise<void> {
  if (!CLASS_MODES.includes(mode)) return;
  await db.runAsync('INSERT INTO g2_class_prefs (user_id, mode, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET mode = excluded.mode, updated_at = excluded.updated_at', [userId, mode, now]);
  await enqueueChange(db, 'g2_class_prefs', userId, 'upsert', { mode }, now);
}

// ---------- Mentorat par jumelage déclaratif ----------
export type Mentorship = { id: string; role: 'mentee' | 'mentor'; exam: string; subject: string; note: string; status: 'queued' | 'matched' | 'cancelled'; matched: string | null };
export async function requestMentorship(db: SQLiteDatabase, userId: string, i: { role: 'mentee' | 'mentor'; exam: string; subject?: string; note?: string }, now: number = Date.now()): Promise<{ ok: true; id: string } | TDenied> {
  const denied = await gate(db, userId, now); if (denied) return denied;
  const s = await safetyState(db, userId, now);
  if (s.minor && i.role === 'mentor') return { ok: false, reason: 'minor_mentor' };
  const exam = i.exam.trim();
  if (exam.length < 2 || exam.length > 80) return { ok: false, reason: 'invalid' };
  for (const x of [exam, i.subject ?? '', i.note ?? '']) { if (!x.trim()) continue; const c = checkContent(x, { minor: s.minor, maxLen: 300 }); if (!c.ok) return { ok: false, reason: 'content', flags: c.hard }; }
  if (await db.getFirstAsync("SELECT id FROM g2_mentorship WHERE user_id = ? AND role = ? AND status <> 'cancelled'", [userId, i.role])) return { ok: false, reason: 'duplicate' };
  const id = newId('g2n');
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO g2_mentorship (id, user_id, role, exam_label, subject, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, userId, i.role, exam, i.subject?.trim() || null, i.note?.trim() || null, now, now]);
    await enqueueChange(db, 'g2_mentorship', id, 'upsert', { id, role: i.role, exam, subject: i.subject?.trim() || null, note: i.note?.trim() || null }, now);
  });
  return { ok: true, id };
}
export async function listMentorship(db: SQLiteDatabase, userId: string): Promise<Mentorship[]> {
  const rows = await db.getAllAsync<{ id: string; role: 'mentee' | 'mentor'; exam_label: string; subject: string | null; note: string | null; status: Mentorship['status']; matched_pseudonym: string | null }>('SELECT * FROM g2_mentorship WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  return rows.map((r) => ({ id: r.id, role: r.role, exam: r.exam_label, subject: r.subject ?? '', note: r.note ?? '', status: r.status, matched: r.matched_pseudonym }));
}
export async function cancelMentorship(db: SQLiteDatabase, userId: string, id: string, now: number = Date.now()): Promise<void> {
  await db.runAsync("UPDATE g2_mentorship SET status = 'cancelled', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'queued'", [now, id, userId]);
}
/** Jumelage décidé par le serveur uniquement. */
export async function applyServerMatch(db: SQLiteDatabase, id: string, pseudonym: string, now: number = Date.now()): Promise<void> {
  await db.runAsync("UPDATE g2_mentorship SET status = 'matched', matched_pseudonym = ?, updated_at = ? WHERE id = ? AND status = 'queued'", [pseudonym, now, id]);
}

// ---------- Envoi ----------
const TABLES: Record<PushEntity, { sql: string }> = {
  booking: { sql: "SELECT id, tutor_id AS tutor, subject, start_at AS startAt, duration_min AS durationMin, trial FROM g2_bookings WHERE user_id = ? AND status = 'requested'" },
  review: { sql: "SELECT id, tutor_id AS tutor, booking_id AS booking, rating, comment FROM g2_reviews WHERE user_id = ? AND status = 'queued'" },
  message: { sql: "SELECT id, tutor_id AS tutor, body FROM g2_messages WHERE user_id = ? AND direction = 'out' AND status = 'queued'" },
  mentorship: { sql: "SELECT id, role, exam_label AS exam, subject, note FROM g2_mentorship WHERE user_id = ? AND status = 'queued'" },
};
/** Envoie ce qui est en attente. Avec la simulation, rien n'est marqué envoyé. Renvoie le nombre d'éléments encore en attente. */
export async function flushTutoring(db: SQLiteDatabase, userId: string, tr: TutoringTransport): Promise<{ sent: number; pending: number; simulated: boolean }> {
  let sent = 0; let pending = 0; let simulated = tr.simulated;
  for (const entity of Object.keys(TABLES) as PushEntity[]) {
    const items = await db.getAllAsync<Record<string, unknown>>(TABLES[entity].sql, [userId]);
    if (!items.length) continue;
    try {
      const r = await tr.push(entity, items);
      simulated = simulated || r.simulated;
      if (!r.simulated) {
        const tbl = { booking: 'g2_bookings', review: 'g2_reviews', message: 'g2_messages', mentorship: 'g2_mentorship' }[entity];
        for (const id of r.accepted) {
          if (entity === 'booking' || entity === 'mentorship') continue; // le statut reste « demandé » jusqu'à la décision du serveur
          await db.runAsync(`UPDATE ${tbl} SET status = 'sent' WHERE id = ? AND user_id = ?`, [id, userId]); sent += 1;
        }
        if (entity === 'booking' || entity === 'mentorship') sent += r.accepted.length;
        pending += items.length - r.accepted.length;
      } else pending += items.length;
    } catch { pending += items.length; }
  }
  return { sent, pending, simulated };
}
