import type { SQLiteDatabase } from 'expo-sqlite';
import type { I18n } from '../data/types';

// Pays couverts en premier. Pour étendre : ajouter un code ici puis augmenter SEED_VERSION dans seed.ts.
export const PILOT_COUNTRIES = ['CM'];

type Requirement = { kind: 'condition' | 'document'; text: I18n };

// Conditions et pièces du concours d'EXEMPLE (fictif)
const DEMO_REQUIREMENTS: Requirement[] = [
  { kind: 'condition', text: { fr: 'Être âgé de 18 à 35 ans (exemple)', en: 'Be aged 18 to 35 (example)', pt: 'Ter entre 18 e 35 anos (exemplo)', ar: 'أن يتراوح العمر بين 18 و35 سنة (مثال)' } },
  { kind: 'condition', text: { fr: 'Être titulaire du baccalauréat (exemple)', en: 'Hold a high school diploma (example)', pt: 'Ter o ensino secundário completo (exemplo)', ar: 'أن يكون حاصلًا على البكالوريا (مثال)' } },
  { kind: 'condition', text: { fr: 'Avoir la nationalité du pays (exemple)', en: 'Hold the country’s nationality (example)', pt: 'Ter a nacionalidade do país (exemplo)', ar: 'أن يحمل جنسية البلد (مثال)' } },
  { kind: 'document', text: { fr: 'Copie de l’acte de naissance (exemple)', en: 'Copy of the birth certificate (example)', pt: 'Cópia da certidão de nascimento (exemplo)', ar: 'نسخة من شهادة الميلاد (مثال)' } },
  { kind: 'document', text: { fr: 'Copie certifiée du diplôme (exemple)', en: 'Certified copy of the diploma (example)', pt: 'Cópia autenticada do diploma (exemplo)', ar: 'نسخة مصادق عليها من الشهادة (مثال)' } },
  { kind: 'document', text: { fr: 'Reçu de paiement des frais (exemple)', en: 'Fee payment receipt (example)', pt: 'Recibo de pagamento das taxas (exemplo)', ar: 'وصل دفع الرسوم (مثال)' } },
];

// Sessions d'EXEMPLE (dates et montants fictifs)
const DEMO_EDITIONS: Record<string, { open: string; close: string; exam: string; fee: number; places: number }> = {
  'DEMO-FP': { open: '2027-01-10', close: '2027-02-28', exam: '2027-04-18', fee: 5000, places: 300 },
  'DEMO-SANTE': { open: '2027-03-01', close: '2027-04-15', exam: '2027-06-12', fee: 7500, places: 120 },
  'DEMO-SECU': { open: '2027-02-15', close: '2027-03-31', exam: '2027-05-30', fee: 3000, places: 500 },
};

// Concours réels : seul le nom est renseigné. Dates, frais, conditions et programme sont à saisir
// depuis les sources officielles via le back-office, puis la fiche passe à « vérifiée ».
const PENDING_NOTE: I18n = {
  fr: 'Fiche en cours de constitution. Consulte le site officiel de l’établissement pour les conditions, les pièces et les dates.',
  en: 'Sheet being compiled. Check the institution’s official website for requirements, documents and dates.',
  pt: 'Ficha em preparação. Consulta o site oficial da instituição para condições, documentos e datas.',
  ar: 'البطاقة قيد الإعداد. راجع الموقع الرسمي للمؤسسة بخصوص الشروط والوثائق والمواعيد.',
};

const REAL_EXAMS: {
  iso2: string;
  code: string;
  category: string;
  name: I18n;
  institution: I18n;
}[] = [
  {
    iso2: 'CM',
    code: 'ENSPY',
    category: 'ingenieur',
    name: {
      fr: 'Concours d’entrée à l’École Nationale Supérieure Polytechnique de Yaoundé (ENSPY)',
      en: 'Entrance exam – National Advanced School of Engineering of Yaoundé (ENSPY)',
    },
    institution: { fr: 'École Nationale Supérieure Polytechnique de Yaoundé', en: 'National Advanced School of Engineering of Yaoundé' },
  },
  {
    iso2: 'CM',
    code: 'ENSPD',
    category: 'ingenieur',
    name: {
      fr: 'Concours d’entrée à l’École Nationale Supérieure Polytechnique de Douala (ENSPD)',
      en: 'Entrance exam – National Advanced School of Engineering of Douala (ENSPD)',
    },
    institution: { fr: 'École Nationale Supérieure Polytechnique de Douala', en: 'National Advanced School of Engineering of Douala' },
  },
];

// Idempotent : peut être rejoué à chaque changement de SEED_VERSION
export async function seedCatalog(db: SQLiteDatabase, now: number): Promise<void> {
  // Pays pilotes
  const marks = PILOT_COUNTRIES.map(() => '?').join(',');
  await db.runAsync(
    `UPDATE countries SET pilot = CASE WHEN iso2 IN (${marks}) THEN 1 ELSE 0 END`,
    PILOT_COUNTRIES,
  );

  // Sessions et conditions des concours d'exemple
  for (const [code, ed] of Object.entries(DEMO_EDITIONS)) {
    const examId = `e_ZZ_${code}`;
    await db.runAsync(
      `INSERT INTO exam_editions
         (id, exam_id, year, registration_open, registration_close, exam_date, fee_amount, fee_currency, places, status, updated_at)
       VALUES (?, ?, 2027, ?, ?, ?, ?, 'XAF', ?, 'planned', ?)
       ON CONFLICT(id) DO UPDATE SET
         registration_open = excluded.registration_open,
         registration_close = excluded.registration_close,
         exam_date = excluded.exam_date,
         fee_amount = excluded.fee_amount,
         places = excluded.places,
         updated_at = excluded.updated_at`,
      [`ed_${examId}_2027`, examId, ed.open, ed.close, ed.exam, ed.fee, ed.places, now],
    );
    for (let i = 0; i < DEMO_REQUIREMENTS.length; i += 1) {
      const r = DEMO_REQUIREMENTS[i];
      await db.runAsync(
        `INSERT INTO exam_requirements (id, exam_id, kind, text_i18n, position, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           kind = excluded.kind, text_i18n = excluded.text_i18n,
           position = excluded.position, updated_at = excluded.updated_at`,
        [`r_${examId}_${i}`, examId, r.kind, JSON.stringify(r.text), i, now],
      );
    }
  }

  // Concours réels : nom seulement. La colonne « verified » n'est jamais écrasée ici.
  for (const e of REAL_EXAMS) {
    await db.runAsync(
      `INSERT INTO exams (id, country_id, code, name_i18n, category, institution, description_i18n, verified, active, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
       ON CONFLICT(id) DO UPDATE SET
         name_i18n = excluded.name_i18n,
         category = excluded.category,
         institution = excluded.institution,
         updated_at = excluded.updated_at`,
      [
        `e_${e.iso2}_${e.code}`,
        `c_${e.iso2}`,
        e.code,
        JSON.stringify(e.name),
        e.category,
        e.institution.fr,
        JSON.stringify(PENDING_NOTE),
        now,
      ],
    );
  }
}
