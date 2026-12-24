import type { Lang } from './lang';

// Titres des groupes du menu (un groupe = un lot de fonctions). Clé = préfixe de l'identifiant d'entrée.
const fr = {
  hubGroups: {
    a1: 'Compte et sécurité', b1: 'Concours', b2: 'Orientation et après-concours', c1: 'Cours et contenus',
    c2: 'Parcours et motivation', c3: 'Outils d’étude', d1: 'Épreuves blanches', d2: 'Écrits et oraux',
    e: 'Assistant intelligent', f: 'Statistiques et impact', g1: 'Communauté', g2: 'Tutorat',
    g3: 'Parents et écoles', h: 'Hors-ligne et données', i: 'Abonnement', j: 'Notifications et bien-être', j2: 'Aide et partage', l: 'Matières et outils',
  } as Record<string, string>,
  hubUi: {
    quick: 'Accès rapide', explore: 'Explorer', all: 'Tout MozLearn', seeAll: 'Tout voir', account: 'Mon compte',
    tabContests: 'Concours', tabRevise: 'Réviser', tabProfile: 'Profil', offlineCalm: 'Vous pouvez continuer à réviser',
    start: 'Commencer', resume: 'Reprendre', functions: 'fonctions', subjects: 'Matières', tools: 'Outils', legal: 'Informations légales',
    progressNow: 'Votre progression', openStats: 'Voir mes statistiques', today: 'Aujourd’hui',
  },
};
export type HubMessages = typeof fr;

const en: HubMessages = {
  hubGroups: {
    a1: 'Account and security', b1: 'Exams', b2: 'Careers and after the exam', c1: 'Courses and content',
    c2: 'Path and motivation', c3: 'Study tools', d1: 'Mock exams', d2: 'Written and oral',
    e: 'Smart assistant', f: 'Statistics and impact', g1: 'Community', g2: 'Tutoring',
    g3: 'Parents and schools', h: 'Offline and data', i: 'Subscription', j: 'Notifications and well-being', j2: 'Help and sharing', l: 'Subjects and tools',
  },
  hubUi: {
    quick: 'Quick access', explore: 'Explore', all: 'All of MozLearn', seeAll: 'See all', account: 'My account',
    tabContests: 'Exams', tabRevise: 'Study', tabProfile: 'Profile', offlineCalm: 'You can keep revising',
    start: 'Start', resume: 'Resume', functions: 'features', subjects: 'Subjects', tools: 'Tools', legal: 'Legal information',
    progressNow: 'Your progress', openStats: 'View my statistics', today: 'Today',
  },
};
const pt: HubMessages = {
  hubGroups: {
    a1: 'Conta e segurança', b1: 'Concursos', b2: 'Orientação e pós-concurso', c1: 'Cursos e conteúdos',
    c2: 'Percurso e motivação', c3: 'Ferramentas de estudo', d1: 'Provas simuladas', d2: 'Escritas e orais',
    e: 'Assistente inteligente', f: 'Estatísticas e impacto', g1: 'Comunidade', g2: 'Tutoria',
    g3: 'Pais e escolas', h: 'Offline e dados', i: 'Assinatura', j: 'Notificações e bem-estar', j2: 'Ajuda e partilha', l: 'Matérias e ferramentas',
  },
  hubUi: {
    quick: 'Acesso rápido', explore: 'Explorar', all: 'Todo o MozLearn', seeAll: 'Ver tudo', account: 'A minha conta',
    tabContests: 'Concursos', tabRevise: 'Rever', tabProfile: 'Perfil', offlineCalm: 'Pode continuar a rever',
    start: 'Começar', resume: 'Retomar', functions: 'funções', subjects: 'Matérias', tools: 'Ferramentas', legal: 'Informações legais',
    progressNow: 'O seu progresso', openStats: 'Ver as minhas estatísticas', today: 'Hoje',
  },
};
const ar: HubMessages = {
  hubGroups: {
    a1: 'الحساب والأمان', b1: 'المسابقات', b2: 'التوجيه وما بعد المسابقة', c1: 'الدروس والمحتوى',
    c2: 'المسار والتحفيز', c3: 'أدوات الدراسة', d1: 'امتحانات تجريبية', d2: 'الكتابي والشفوي',
    e: 'المساعد الذكي', f: 'الإحصاءات والأثر', g1: 'المجتمع', g2: 'الدروس الخصوصية',
    g3: 'الأولياء والمدارس', h: 'دون اتصال والبيانات', i: 'الاشتراك', j: 'الإشعارات والرفاهية', j2: 'المساعدة والمشاركة', l: 'المواد والأدوات',
  },
  hubUi: {
    quick: 'وصول سريع', explore: 'استكشف', all: 'كل MozLearn', seeAll: 'عرض الكل', account: 'حسابي',
    tabContests: 'المسابقات', tabRevise: 'راجع', tabProfile: 'الملف', offlineCalm: 'يمكنك متابعة المراجعة',
    start: 'ابدأ', resume: 'متابعة', functions: 'ميزات', subjects: 'المواد', tools: 'الأدوات', legal: 'معلومات قانونية',
    progressNow: 'تقدمك', openStats: 'عرض إحصاءاتي', today: 'اليوم',
  },
};

export const hubMessages: Record<Lang, HubMessages> = { fr, en, ar, pt };
