import type { ExamCategory, I18n, PaperFormat } from '../types';

export const EXAM_CATEGORIES: { code: ExamCategory; icon: string; name: I18n }[] = [
  { code: 'fonction_publique', icon: 'business-outline',
    name: { fr: 'Fonction publique', en: 'Civil service', ar: 'الوظيفة العمومية', pt: 'Função pública' } },
  { code: 'ecole_nationale', icon: 'school-outline',
    name: { fr: 'Écoles nationales', en: 'National schools', ar: 'المدارس الوطنية', pt: 'Escolas nacionais' } },
  { code: 'sante', icon: 'medkit-outline',
    name: { fr: 'Santé', en: 'Health', ar: 'الصحة', pt: 'Saúde' } },
  { code: 'ingenieur', icon: 'construct-outline',
    name: { fr: 'Ingénieur et technique', en: 'Engineering and technical', ar: 'الهندسة والتقنية', pt: 'Engenharia e técnica' } },
  { code: 'securite_defense', icon: 'shield-outline',
    name: { fr: 'Sécurité et défense', en: 'Security and defense', ar: 'الأمن والدفاع', pt: 'Segurança e defesa' } },
  { code: 'enseignement', icon: 'book-outline',
    name: { fr: 'Enseignement', en: 'Teaching', ar: 'التعليم', pt: 'Ensino' } },
  { code: 'justice', icon: 'scale-outline',
    name: { fr: 'Justice', en: 'Justice', ar: 'العدالة', pt: 'Justiça' } },
  { code: 'finance', icon: 'cash-outline',
    name: { fr: 'Finances, douanes et impôts', en: 'Finance, customs and tax', ar: 'المالية والجمارك والضرائب', pt: 'Finanças, alfândegas e impostos' } },
  { code: 'bourse', icon: 'ribbon-outline',
    name: { fr: 'Bourses et organisations internationales', en: 'Scholarships and international organizations', ar: 'المنح والمنظمات الدولية', pt: 'Bolsas e organizações internacionais' } },
  { code: 'autre', icon: 'ellipsis-horizontal-circle-outline',
    name: { fr: 'Autres concours', en: 'Other exams', ar: 'مسابقات أخرى', pt: 'Outros concursos' } },
];

export type PaperSeed = {
  subject: string;
  coefficient: number;
  durationMin: number;
  format: PaperFormat;
  maxScore: number;
  negativeMarking: number;
};

export type DemoExamSeed = {
  code: string;
  category: ExamCategory;
  isExample: true;
  name: I18n;
  papers: PaperSeed[];
};

export const DEMO_EXAMS: DemoExamSeed[] = [
  {
    code: 'DEMO-FP',
    category: 'fonction_publique',
    isExample: true,
    name: {
      fr: '[Exemple] Concours de la fonction publique',
      en: '[Example] Civil service exam',
      ar: '[مثال] مسابقة الوظيفة العمومية',
      pt: '[Exemplo] Concurso da função pública',
    },
    papers: [
      { subject: 'culture_generale', coefficient: 3, durationMin: 120, format: 'qcm', maxScore: 20, negativeMarking: 0.25 },
      { subject: 'logique', coefficient: 2, durationMin: 90, format: 'qcm', maxScore: 20, negativeMarking: 0.25 },
      { subject: 'francais', coefficient: 2, durationMin: 120, format: 'written', maxScore: 20, negativeMarking: 0 },
    ],
  },
  {
    code: 'DEMO-SANTE',
    category: 'sante',
    isExample: true,
    name: {
      fr: '[Exemple] Concours d’entrée en santé',
      en: '[Example] Health sector entrance exam',
      ar: '[مثال] مسابقة الدخول إلى قطاع الصحة',
      pt: '[Exemplo] Concurso de acesso à saúde',
    },
    papers: [
      { subject: 'biologie', coefficient: 3, durationMin: 120, format: 'qcm', maxScore: 20, negativeMarking: 0.25 },
      { subject: 'sciences_physiques', coefficient: 2, durationMin: 90, format: 'qcm', maxScore: 20, negativeMarking: 0.25 },
      { subject: 'culture_generale', coefficient: 1, durationMin: 60, format: 'qcm', maxScore: 20, negativeMarking: 0 },
    ],
  },
  {
    code: 'DEMO-SECU',
    category: 'securite_defense',
    isExample: true,
    name: {
      fr: '[Exemple] Concours sécurité et défense',
      en: '[Example] Security and defense exam',
      ar: '[مثال] مسابقة الأمن والدفاع',
      pt: '[Exemplo] Concurso de segurança e defesa',
    },
    papers: [
      { subject: 'culture_generale', coefficient: 2, durationMin: 90, format: 'qcm', maxScore: 20, negativeMarking: 0 },
      { subject: 'sport', coefficient: 3, durationMin: 45, format: 'practical', maxScore: 20, negativeMarking: 0 },
      { subject: 'entretien', coefficient: 2, durationMin: 20, format: 'oral', maxScore: 20, negativeMarking: 0 },
    ],
  },
];
