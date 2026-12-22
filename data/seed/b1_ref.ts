// Lot b1 : référentiel du recensement « Concours accessibles en Afrique – 2026 / projection 2027 »
// (document du propriétaire, version du 10 décembre 2026). Données réelles, verified = 0 jusqu'à validation humaine.
import type { I18n } from '../types';

export const B1_SOURCE_LABEL = 'Recensement « Concours accessibles en Afrique » 2026-2027 (version du 10 décembre 2026)';
export const B1_CHECKED_ON = '2026-12-10';

export type FamilySeed = { code: string; name: I18n; papers: string };

export const FAMILIES: FamilySeed[] = [
  { code: 'F1', name: { fr: 'Sciences exactes – niveau Bac', en: 'Exact sciences – Bac level', pt: 'Ciências exatas – nível secundário', ar: 'العلوم الدقيقة – مستوى البكالوريا' },
    papers: 'Maths, physique-chimie (programme de terminale C/D/E), parfois français, anglais, logique. Souvent des QCM ou exercices courts.' },
  { code: 'F2', name: { fr: 'Sciences exactes – niveau Bac+2 / prépa', en: 'Exact sciences – Bac+2 / prep level', pt: 'Ciências exatas – nível Bac+2 / preparatório', ar: 'العلوم الدقيقة – مستوى باك+2 / تحضيري' },
    papers: 'Maths et physique de niveau prépa ou L2 (maths, physique, informatique, sciences de l’ingénieur, SI), français/anglais, puis oraux.' },
  { code: 'F3', name: { fr: 'Statistique, économie quantitative, démographie', en: 'Statistics, quantitative economics, demography', pt: 'Estatística, economia quantitativa, demografia', ar: 'الإحصاء والاقتصاد الكمي والديموغرافيا' },
    papers: 'Maths (analyse, algèbre, probabilités), économie, ordre général (dissertation), contraction de texte, anglais.' },
  { code: 'F4', name: { fr: 'Santé (médecine, infirmier, vétérinaire)', en: 'Health (medicine, nursing, veterinary)', pt: 'Saúde (medicina, enfermagem, veterinária)', ar: 'الصحة (طب وتمريض وبيطرة)' },
    papers: 'SVT/biologie, chimie, physique, parfois maths et culture générale ; QCM fréquents.' },
  { code: 'F5', name: { fr: 'Administration publique, magistrature, relations internationales', en: 'Public administration, judiciary, international relations', pt: 'Administração pública, magistratura, relações internacionais', ar: 'الإدارة العمومية والقضاء والعلاقات الدولية' },
    papers: 'Culture générale, dissertation, note de synthèse/résumé, droit public, économie, finances publiques, oral de jury.' },
  { code: 'F6', name: { fr: 'Sécurité et défense (police, gendarmerie, douanes, armée, forêts)', en: 'Security and defence (police, gendarmerie, customs, army, forestry)', pt: 'Segurança e defesa (polícia, gendarmaria, alfândegas, exército, florestas)', ar: 'الأمن والدفاع (شرطة ودرك وجمارك وجيش وغابات)' },
    papers: 'Culture générale, français, maths de base, psychotechnique, épreuves sportives, visite médicale.' },
  { code: 'F7', name: { fr: 'Enseignement (instituteurs, professeurs, enseignants-chercheurs)', en: 'Teaching (primary, secondary, lecturers)', pt: 'Ensino (professores, docentes-investigadores)', ar: 'التعليم (معلمون وأساتذة وباحثون)' },
    papers: 'Français, maths, culture générale, psychopédagogie, épreuve de spécialité.' },
  { code: 'F8', name: { fr: 'Banque, finance, assurance, gestion', en: 'Banking, finance, insurance, management', pt: 'Banca, finanças, seguros, gestão', ar: 'البنوك والمالية والتأمين والتسيير' },
    papers: 'Économie, finance, comptabilité, maths financières, culture générale, tests psychotechniques et entretiens.' },
  { code: 'F9', name: { fr: 'Journalisme et communication', en: 'Journalism and communication', pt: 'Jornalismo e comunicação', ar: 'الصحافة والاتصال' },
    papers: 'Culture générale et actualité, expression écrite, langues, test d’aptitude rédactionnelle.' },
  { code: 'F10', name: { fr: 'Carrières internationales (ONU, BAD, CEDEAO, FAO)', en: 'International careers (UN, AfDB, ECOWAS, FAO)', pt: 'Carreiras internacionais (ONU, BAD, CEDEAO, FAO)', ar: 'المسارات الدولية (الأمم المتحدة، بنك التنمية الإفريقي، إيكواس، الفاو)' },
    papers: 'Anglais (et français), raisonnement, épreuve technique dans le domaine annuel, entretien par compétences.' },
  { code: 'F11', name: { fr: 'Agronomie, eaux et forêts, environnement', en: 'Agronomy, water and forestry, environment', pt: 'Agronomia, águas e florestas, ambiente', ar: 'الزراعة والمياه والغابات والبيئة' },
    papers: 'SVT, maths, physique-chimie, culture générale ; épreuves sportives pour les forêts.' },
];

export type BaseSeed = { code: string; name: I18n; content: string; covers: string };

export const BASES: BaseSeed[] = [
  { code: 'A', name: { fr: 'Sciences du Bac', en: 'Bac sciences', pt: 'Ciências do secundário', ar: 'علوم البكالوريا' },
    content: 'Maths et physique-chimie de terminale, logique',
    covers: 'F1 en entier, entrée dans F3 (AS/ITS), EAMAC technicien, IAI, ENSA, INP-HB, JAMB, médecine (avec socle D)' },
  { code: 'B', name: { fr: 'Sciences Bac+2', en: 'Bac+2 sciences', pt: 'Ciências Bac+2', ar: 'علوم باك+2' },
    content: 'Maths et physique de prépa, informatique, SI',
    covers: 'F2 : CNC, X, REPFIS, INP-HB Ingénieur, EAMAC ingénieur, ISE option maths' },
  { code: 'C', name: { fr: 'Culture générale et expression', en: 'General knowledge and writing', pt: 'Cultura geral e expressão', ar: 'الثقافة العامة والتعبير' },
    content: 'Dissertation, résumé, note de synthèse, actualité africaine et internationale',
    covers: 'F5, F7, F9 et l’ordre général de F3 ; partie écrite de F6 et F8' },
  { code: 'D', name: { fr: 'Sciences de la vie', en: 'Life sciences', pt: 'Ciências da vida', ar: 'علوم الحياة' },
    content: 'SVT, chimie, physique appliquée', covers: 'F4 et F11' },
  { code: 'E', name: { fr: 'Économie, droit, finance', en: 'Economics, law, finance', pt: 'Economia, direito, finanças', ar: 'الاقتصاد والقانون والمالية' },
    content: 'Micro/macro, finances publiques, droit public, comptabilité',
    covers: 'F5, F8, ISE option économie, BEAC/BCEAO, IIA' },
  { code: 'F', name: { fr: 'Tests psychotechniques et QCM', en: 'Psychotechnical tests and MCQ', pt: 'Testes psicotécnicos e QCM', ar: 'الاختبارات السيكوتقنية والأسئلة المتعددة' },
    content: 'Raisonnement logique, suites, calcul rapide, aptitude verbale',
    covers: 'F6, concours directs (Burkina, CI), BEAC, BCEAO, ONU YPP' },
  { code: 'G', name: { fr: 'Anglais', en: 'English', pt: 'Inglês', ar: 'اللغة الإنجليزية' },
    content: 'Compréhension, grammaire, QCM, expression',
    covers: 'F10, F3 (QCM 2026), EAMAC, JAMB, F2' },
  { code: 'H', name: { fr: 'Oraux et entretiens', en: 'Orals and interviews', pt: 'Orais e entrevistas', ar: 'الامتحانات الشفوية والمقابلات' },
    content: 'Présentation, motivation, entretien par compétences',
    covers: 'ENA, BEAC, ONU, BAD, FASTEF, X…' },
];

/** Lien socle -> famille entière (scope full) ou -> concours (code ou « *ENA* ») ; partial = « partie » du concours. */
export type BaseLink = { base: string; family?: string; exams?: string[]; scope: 'full' | 'partial'; note?: string };

// Exemples de codes : voir data/seed/b1_exams.ts (clé = iso:code). « INT:ISE-CL-AS ».
export const BASE_LINKS: BaseLink[] = [
  { base: 'A', family: 'F1', scope: 'full' },
  { base: 'A', exams: ['INT:ISE-CL-AS', 'INT:ITS', 'INT:EAMAC', 'INT:IAI', 'MA:ENSA', 'NG:JAMB'], scope: 'full', note: 'entrée dans F3 (AS/ITS), EAMAC technicien, IAI, ENSA, JAMB' },
  { base: 'A', exams: ['MA:MED-COMMUN', 'CM:FMSB'], scope: 'partial', note: 'médecine (avec socle D)' },
  { base: 'B', family: 'F2', scope: 'full' },
  { base: 'B', exams: ['INT:ISE-MATHS', 'INT:EAMAC', 'MA:CNC'], scope: 'partial', note: 'ISE option maths, EAMAC ingénieur, CNC' },
  { base: 'C', family: 'F5', scope: 'full' },
  { base: 'C', family: 'F7', scope: 'full' },
  { base: 'C', family: 'F9', scope: 'full' },
  { base: 'C', exams: ['INT:ISE-CL-AS', 'INT:ISE-ECO', 'INT:ISE-MATHS', 'INT:ITS'], scope: 'partial', note: 'ordre général de F3' },
  { base: 'C', family: 'F6', scope: 'partial', note: 'partie écrite' },
  { base: 'C', family: 'F8', scope: 'partial', note: 'partie écrite' },
  { base: 'D', family: 'F4', scope: 'full' },
  { base: 'D', family: 'F11', scope: 'full' },
  { base: 'E', family: 'F5', scope: 'full' },
  { base: 'E', family: 'F8', scope: 'full' },
  { base: 'E', exams: ['INT:ISE-ECO', 'INT:BEAC', 'INT:BCEAO'], scope: 'full', note: 'ISE option économie, BEAC/BCEAO' },
  { base: 'F', family: 'F6', scope: 'full' },
  { base: 'F', exams: ['BF:DIRECTS', 'CI:ADMIN', 'INT:BEAC', 'INT:BCEAO', 'INT:ONU-YPP'], scope: 'full', note: 'concours directs (Burkina, CI), BEAC, BCEAO, ONU YPP' },
  { base: 'G', family: 'F10', scope: 'full' },
  { base: 'G', exams: ['INT:ISE-CL-AS', 'INT:ISE-ECO', 'INT:ISE-MATHS'], scope: 'partial', note: 'F3 : QCM d’anglais depuis 2026 (option économie et option maths)' },
  { base: 'G', exams: ['INT:EAMAC', 'NG:JAMB'], scope: 'full' },
  { base: 'G', family: 'F2', scope: 'partial' },
  { base: 'H', exams: ['CI:ENA', 'SN:ENA', 'CD:ENA', 'INT:BEAC', 'INT:ONU-YPP', 'INT:BAD-YPP', 'SN:FASTEF'], scope: 'full', note: 'ENA, BEAC, ONU, BAD, FASTEF' },
];

export type MatterSeed = { code: string; name: I18n };
export const MATTERS: MatterSeed[] = [
  { code: 'francais', name: { fr: 'Français / contraction', en: 'French / text summary', pt: 'Francês / resumo de texto', ar: 'الفرنسية / تلخيص النص' } },
  { code: 'culture_generale', name: { fr: 'Culture générale', en: 'General knowledge', pt: 'Cultura geral', ar: 'الثقافة العامة' } },
  { code: 'maths_bepc', name: { fr: 'Maths niveau BEPC', en: 'Maths – BEPC level', pt: 'Matemática – nível BEPC', ar: 'رياضيات – مستوى الإعدادي' } },
  { code: 'maths_bac', name: { fr: 'Maths niveau Bac', en: 'Maths – Bac level', pt: 'Matemática – nível secundário', ar: 'رياضيات – مستوى البكالوريا' } },
  { code: 'maths_bac2', name: { fr: 'Maths Bac+2', en: 'Maths – Bac+2', pt: 'Matemática – Bac+2', ar: 'رياضيات – باك+2' } },
  { code: 'physique_chimie', name: { fr: 'Physique-chimie', en: 'Physics-chemistry', pt: 'Física-química', ar: 'الفيزياء والكيمياء' } },
  { code: 'svt_biologie', name: { fr: 'SVT / biologie', en: 'Life and earth sciences / biology', pt: 'Ciências da vida / biologia', ar: 'علوم الحياة والأرض / الأحياء' } },
  { code: 'anglais', name: { fr: 'Anglais', en: 'English', pt: 'Inglês', ar: 'الإنجليزية' } },
  { code: 'economie', name: { fr: 'Économie', en: 'Economics', pt: 'Economia', ar: 'الاقتصاد' } },
  { code: 'droit', name: { fr: 'Droit', en: 'Law', pt: 'Direito', ar: 'القانون' } },
  { code: 'compta_finance', name: { fr: 'Comptabilité / finance', en: 'Accounting / finance', pt: 'Contabilidade / finanças', ar: 'المحاسبة / المالية' } },
  { code: 'logique_psycho', name: { fr: 'Logique / psychotechnique', en: 'Logic / psychotechnical', pt: 'Lógica / psicotécnico', ar: 'المنطق / السيكوتقني' } },
  { code: 'informatique', name: { fr: 'Informatique', en: 'Computer science', pt: 'Informática', ar: 'المعلوماتية' } },
  { code: 'sport', name: { fr: 'Épreuves sportives', en: 'Sports tests', pt: 'Provas desportivas', ar: 'الاختبارات الرياضية' } },
  { code: 'oral', name: { fr: 'Oral de jury', en: 'Jury oral', pt: 'Oral de júri', ar: 'الشفوي أمام اللجنة' } },
];

/** Matrice du recensement : c = matière centrale (●), p = présente dans une partie des concours (○). */
export const MATRIX: Record<string, Record<string, 'c' | 'p'>> = {
  francais: { F1: 'p', F2: 'p', F3: 'c', F4: 'p', F5: 'c', F6: 'c', F7: 'c', F8: 'p', F9: 'c', F10: 'p', F11: 'p' },
  culture_generale: { F3: 'c', F4: 'p', F5: 'c', F6: 'c', F7: 'c', F8: 'c', F9: 'c', F11: 'p' },
  maths_bepc: { F6: 'c', F7: 'p' },
  maths_bac: { F1: 'c', F3: 'c', F4: 'p', F7: 'p', F8: 'p', F11: 'c' },
  maths_bac2: { F2: 'c', F3: 'c', F8: 'p' },
  physique_chimie: { F1: 'c', F2: 'c', F4: 'c', F11: 'c' },
  svt_biologie: { F4: 'c', F11: 'c' },
  anglais: { F1: 'p', F2: 'p', F3: 'c', F5: 'p', F8: 'p', F9: 'c', F10: 'c' },
  economie: { F3: 'c', F5: 'c', F8: 'c', F10: 'p' },
  droit: { F5: 'c', F6: 'p', F8: 'p' },
  compta_finance: { F5: 'p', F8: 'c' },
  logique_psycho: { F1: 'p', F5: 'p', F6: 'c', F8: 'c', F10: 'c' },
  informatique: { F1: 'p', F2: 'c' },
  sport: { F6: 'c', F11: 'p' },
  oral: { F2: 'c', F4: 'p', F5: 'c', F6: 'p', F7: 'c', F8: 'c', F9: 'c', F10: 'c' },
};

export type SourceSeed = { id: string; iso?: string; label: string; domain?: string };
/** Section 8 du recensement : « Où suivre les avis officiels ». domain absent = intitulé sans adresse précise. */
export const SOURCES: SourceSeed[] = [
  { id: 'stat_capesa', label: 'Statistique (ISE/AS/ITS)', domain: 'capesa.ensai.fr' },
  { id: 'stat_dns', label: 'Directions nationales de la statistique' },
  { id: 'eamac', label: 'EAMAC', domain: 'eamac.ne' },
  { id: 'x', label: 'École polytechnique (X) – admission internationale', domain: 'polytechnique.edu' },
  { id: 'ma_cursus', iso: 'MA', label: 'Maroc', domain: 'cursussup.gov.ma' },
  { id: 'ma_cnc', iso: 'MA', label: 'CNC : site de la présidence du CNC (INSEA)' },
  { id: 'ci_fp', iso: 'CI', label: 'Côte d’Ivoire – fonction publique', domain: 'fonctionpublique.gouv.ci' },
  { id: 'ci_ena', iso: 'CI', label: 'Côte d’Ivoire – ENA', domain: 'ena.ci' },
  { id: 'ci_inphb', iso: 'CI', label: 'Côte d’Ivoire – INP-HB', domain: 'inphb.edu.ci' },
  { id: 'ci_portails', iso: 'CI', label: 'Côte d’Ivoire – portails ciconcours' },
  { id: 'sn_ena', iso: 'SN', label: 'Sénégal – ENA', domain: 'ena.sn' },
  { id: 'sn_ept', iso: 'SN', label: 'Sénégal – EPT Thiès', domain: 'concours.ept.edu.sn' },
  { id: 'sn_esp', iso: 'SN', label: 'Sénégal – ESP', domain: 'esp.sn' },
  { id: 'sn_police', iso: 'SN', label: 'Sénégal – Police nationale', domain: 'policenationale.gouv.sn' },
  { id: 'sn_douanes', iso: 'SN', label: 'Sénégal – École des douanes', domain: 'ecoledesdouanes.sn' },
  { id: 'cm_minesup', iso: 'CM', label: 'Cameroun – MINESUP', domain: 'minesup.gov.cm' },
  { id: 'cm_poly', iso: 'CM', label: 'Cameroun – concours Polytechnique', domain: 'concours.polytechnique.cm' },
  { id: 'cm_minfopra', iso: 'CM', label: 'Cameroun – MINFOPRA' },
  { id: 'cm_dgsn', iso: 'CM', label: 'Cameroun – DGSN' },
  { id: 'bf_econcours', iso: 'BF', label: 'Burkina Faso – e-concours', domain: 'econcours.gov.bf' },
  { id: 'bf_concours', iso: 'BF', label: 'Burkina Faso – concours', domain: 'concours.gov.bf' },
  { id: 'tg_fp', iso: 'TG', label: 'Togo – fonction publique', domain: 'fonctionpublique.gouv.tg' },
  { id: 'bj_gouv', iso: 'BJ', label: 'Bénin – gouvernement', domain: 'gouv.bj' },
  { id: 'bj_sup', iso: 'BJ', label: 'Bénin – enseignement supérieur', domain: 'enseignementsuperieur.gouv.bj' },
  { id: 'ng_jamb', iso: 'NG', label: 'Nigeria – JAMB', domain: 'jamb.gov.ng' },
  { id: 'beac', label: 'BEAC', domain: 'beac.int' },
  { id: 'bceao', label: 'BCEAO – portail de recrutement' },
  { id: 'un_ypp', label: 'ONU – Young Professionals Programme', domain: 'careers.un.org/ypp' },
  { id: 'afdb', label: 'Banque africaine de développement', domain: 'afdb.org' },
  { id: 'fao', label: 'FAO', domain: 'fao.org' },
];
/** Rattachement concours -> sources (id ci-dessus). Les sources de pays (iso) s'appliquent à tous les concours du pays. */
export const EXAM_SOURCES: Record<string, string[]> = {
  'INT:ISE-CL-AS': ['stat_capesa', 'stat_dns'],
  'INT:ISE-ECO': ['stat_capesa', 'stat_dns'],
  'INT:ISE-MATHS': ['stat_capesa', 'stat_dns'],
  'INT:ITS': ['stat_capesa', 'stat_dns'],
  'INT:EAMAC': ['eamac'],
  'INT:BEAC': ['beac'],
  'INT:BCEAO': ['bceao'],
  'INT:ONU-YPP': ['un_ypp'],
  'INT:BAD-YPP': ['afdb'],
  'MA:CNC': ['ma_cnc'],
  'CI:ENA': ['ci_ena'],
  'SN:ENA': ['sn_ena'],
  'SN:EPT': ['sn_ept'],
  'SN:SECU': ['sn_police', 'sn_douanes'],
};
