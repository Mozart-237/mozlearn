import type { I18n } from '../types';

export type SubjectSeed = {
  code: string;
  name: I18n;
  icon: string;
  color: string;
};

export const SUBJECTS: SubjectSeed[] = [
  { code: 'culture_generale', icon: 'globe-outline', color: '#38BDF8',
    name: { fr: 'Culture générale', en: 'General knowledge', ar: 'الثقافة العامة', pt: 'Cultura geral' } },
  { code: 'mathematiques', icon: 'calculator-outline', color: '#F59E0B',
    name: { fr: 'Mathématiques', en: 'Mathematics', ar: 'الرياضيات', pt: 'Matemática' } },
  { code: 'logique', icon: 'bulb-outline', color: '#FBBF24',
    name: { fr: 'Logique et raisonnement', en: 'Logic and reasoning', ar: 'المنطق والاستدلال', pt: 'Lógica e raciocínio' } },
  { code: 'psychotechnique', icon: 'extension-puzzle-outline', color: '#A78BFA',
    name: { fr: 'Tests psychotechniques', en: 'Psychotechnical tests', ar: 'الاختبارات السيكوتقنية', pt: 'Testes psicotécnicos' } },
  { code: 'francais', icon: 'book-outline', color: '#F87171',
    name: { fr: 'Français', en: 'French', ar: 'اللغة الفرنسية', pt: 'Francês' } },
  { code: 'anglais', icon: 'language-outline', color: '#60A5FA',
    name: { fr: 'Anglais', en: 'English', ar: 'اللغة الإنجليزية', pt: 'Inglês' } },
  { code: 'arabe', icon: 'text-outline', color: '#34D399',
    name: { fr: 'Arabe', en: 'Arabic', ar: 'اللغة العربية', pt: 'Árabe' } },
  { code: 'portugais', icon: 'chatbubbles-outline', color: '#2DD4BF',
    name: { fr: 'Portugais', en: 'Portuguese', ar: 'اللغة البرتغالية', pt: 'Português' } },
  { code: 'droit', icon: 'scale-outline', color: '#94A3B8',
    name: { fr: 'Droit', en: 'Law', ar: 'القانون', pt: 'Direito' } },
  { code: 'droit_public', icon: 'business-outline', color: '#64748B',
    name: { fr: 'Droit public et administratif', en: 'Public and administrative law', ar: 'القانون العام والإداري', pt: 'Direito público e administrativo' } },
  { code: 'economie', icon: 'trending-up-outline', color: '#22C55E',
    name: { fr: 'Économie', en: 'Economics', ar: 'الاقتصاد', pt: 'Economia' } },
  { code: 'finances_publiques', icon: 'cash-outline', color: '#16A34A',
    name: { fr: 'Finances publiques', en: 'Public finance', ar: 'المالية العامة', pt: 'Finanças públicas' } },
  { code: 'histoire_geo', icon: 'map-outline', color: '#FB923C',
    name: { fr: 'Histoire et géographie', en: 'History and geography', ar: 'التاريخ والجغرافيا', pt: 'História e geografia' } },
  { code: 'institutions', icon: 'flag-outline', color: '#EF4444',
    name: { fr: 'Institutions et organisations africaines', en: 'African institutions and organizations', ar: 'المؤسسات والمنظمات الإفريقية', pt: 'Instituições e organizações africanas' } },
  { code: 'actualites', icon: 'newspaper-outline', color: '#06B6D4',
    name: { fr: 'Actualités', en: 'Current affairs', ar: 'الأحداث الجارية', pt: 'Atualidades' } },
  { code: 'sciences_physiques', icon: 'flask-outline', color: '#8B5CF6',
    name: { fr: 'Sciences physiques', en: 'Physical sciences', ar: 'العلوم الفيزيائية', pt: 'Ciências físicas' } },
  { code: 'biologie', icon: 'medkit-outline', color: '#EC4899',
    name: { fr: 'Biologie et santé', en: 'Biology and health', ar: 'الأحياء والصحة', pt: 'Biologia e saúde' } },
  { code: 'informatique', icon: 'laptop-outline', color: '#0EA5E9',
    name: { fr: 'Informatique', en: 'Computer science', ar: 'المعلوماتية', pt: 'Informática' } },
  { code: 'gestion_admin', icon: 'briefcase-outline', color: '#A3A3A3',
    name: { fr: 'Gestion et administration', en: 'Management and administration', ar: 'التسيير والإدارة', pt: 'Gestão e administração' } },
  { code: 'sport', icon: 'barbell-outline', color: '#F97316',
    name: { fr: 'Épreuves physiques', en: 'Physical tests', ar: 'الاختبارات البدنية', pt: 'Provas físicas' } },
  { code: 'entretien', icon: 'mic-outline', color: '#14B8A6',
    name: { fr: 'Entretien et oral', en: 'Interview and oral', ar: 'المقابلة والامتحان الشفوي', pt: 'Entrevista e prova oral' } },
  { code: 'redaction', icon: 'create-outline', color: '#C084FC',
    name: { fr: 'Rédaction et synthèse', en: 'Writing and synthesis', ar: 'التحرير والتلخيص', pt: 'Redação e síntese' } },
];
