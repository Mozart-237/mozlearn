import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { cleanDiplomas, isEducationLevel, parseDiplomas, type EducationLevel } from './rules';

export type Profile = {
  id: string;
  displayName: string;
  countryId: string | null;
  countryPhoneCode: string;
  region: string;
  city: string;
  educationLevel: EducationLevel | null;
  series: string;
  diplomas: string[];
  phone: string | null;
  phoneVerified: boolean;
};

type Row = {
  id: string;
  display_name: string;
  country_id: string | null;
  region: string | null;
  city: string | null;
  education_level: string | null;
  series: string | null;
  diplomas: string | null;
  phone: string | null;
  phone_verified_at: number | null;
  phone_code: string | null;
};

export async function loadProfile(db: SQLiteDatabase): Promise<Profile | null> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return null;
  const r = await db.getFirstAsync<Row>(
    `SELECT u.id, u.display_name, u.country_id, u.region, u.city, u.education_level,
            u.series, u.diplomas, u.phone, u.phone_verified_at, c.phone_code AS phone_code
     FROM users u LEFT JOIN countries c ON c.id = u.country_id WHERE u.id = ?`,
    [userId],
  );
  if (!r) return null;
  return {
    id: r.id,
    displayName: r.display_name,
    countryId: r.country_id,
    countryPhoneCode: r.phone_code ?? '',
    region: r.region ?? '',
    city: r.city ?? '',
    educationLevel: isEducationLevel(r.education_level) ? r.education_level : null,
    series: r.series ?? '',
    diplomas: parseDiplomas(r.diplomas),
    phone: r.phone,
    phoneVerified: r.phone_verified_at !== null,
  };
}

export type ProfileEdit = {
  displayName: string;
  region: string;
  city: string;
  educationLevel: EducationLevel | null;
  series: string;
  diplomas: string[];
};

const clip = (v: string, n: number) => v.replace(/\s+/g, ' ').trim().slice(0, n);

export async function saveProfile(db: SQLiteDatabase, userId: string, edit: ProfileEdit): Promise<void> {
  const name = clip(edit.displayName, 40);
  if (!name) throw new Error('name_required');
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE users SET display_name = ?, region = ?, city = ?, education_level = ?,
              series = ?, diplomas = ?, updated_at = ? WHERE id = ?`,
      [
        name,
        clip(edit.region, 60),
        clip(edit.city, 60),
        edit.educationLevel,
        clip(edit.series, 30),
        JSON.stringify(cleanDiplomas(edit.diplomas)),
        now,
        userId,
      ],
    );
    const record = await db.getFirstAsync<Record<string, unknown>>(
      'SELECT * FROM users WHERE id = ?',
      [userId],
    );
    if (record) await enqueueChange(db, 'users', userId, 'upsert', record, now);
  });
}
