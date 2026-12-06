import type { Lang } from './lang';

const fr = {
  main: {
    noTasks: 'Aucune tâche prévue aujourd’hui.',
    restDay: 'Jour de repos : recharge tes batteries.',
    noPlan: 'Aucun plan actif pour le moment.',
    createPlan: 'Créer mon plan',
    examDay: 'C’est le jour du concours !',
    tasksDone: 'tâches terminées',
    todayProgress: 'Progression du jour',
    comingSoon: 'Bientôt disponible',
    practiceIntro: 'Choisis comment t’entraîner',
  },
};

export type MainMessages = typeof fr;

const en: MainMessages = {
  main: {
    noTasks: 'No tasks planned for today.',
    restDay: 'Rest day: recharge your batteries.',
    noPlan: 'No active plan right now.',
    createPlan: 'Create my plan',
    examDay: 'It’s exam day!',
    tasksDone: 'tasks completed',
    todayProgress: 'Today’s progress',
    comingSoon: 'Coming soon',
    practiceIntro: 'Choose how to practice',
  },
};

const pt: MainMessages = {
  main: {
    noTasks: 'Nenhuma tarefa prevista para hoje.',
    restDay: 'Dia de descanso: recarrega as energias.',
    noPlan: 'Nenhum plano ativo de momento.',
    createPlan: 'Criar o meu plano',
    examDay: 'É o dia do concurso!',
    tasksDone: 'tarefas concluídas',
    todayProgress: 'Progresso de hoje',
    comingSoon: 'Brevemente',
    practiceIntro: 'Escolhe como praticar',
  },
};

const ar: MainMessages = {
  main: {
    noTasks: 'لا توجد مهام مبرمجة لليوم.',
    restDay: 'يوم راحة: جدّد نشاطك.',
    noPlan: 'لا توجد خطة نشطة حاليًا.',
    createPlan: 'أنشئ خطتي',
    examDay: 'إنه يوم المسابقة!',
    tasksDone: 'مهام منجزة',
    todayProgress: 'تقدّم اليوم',
    comingSoon: 'قريبًا',
    practiceIntro: 'اختر طريقة التدرّب',
  },
};

export const mainMessages: Record<Lang, MainMessages> = { fr, en, ar, pt };
