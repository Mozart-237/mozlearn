import type { I18n } from '../types';

export type DiagnosticQuestion = {
  id: string;
  statement: I18n;
  choices: I18n[];
  correctIndex: number;
};

const n = (value: string): I18n => ({ fr: value });

export const DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  {
    id: 'dq1',
    statement: {
      fr: 'Combien font 15 × 6 ?',
      en: 'What is 15 × 6?',
      pt: 'Quanto é 15 × 6?',
      ar: 'ما ناتج 15 × 6؟',
    },
    choices: [n('80'), n('96'), n('90'), n('100')],
    correctIndex: 2,
  },
  {
    id: 'dq2',
    statement: {
      fr: 'Quel nombre complète la suite : 3, 6, 12, 24, … ?',
      en: 'Which number completes the sequence: 3, 6, 12, 24, … ?',
      pt: 'Que número completa a sequência: 3, 6, 12, 24, … ?',
      ar: 'ما العدد الذي يكمل المتتالية: 3، 6، 12، 24، … ؟',
    },
    choices: [n('36'), n('48'), n('30'), n('60')],
    correctIndex: 1,
  },
  {
    id: 'dq3',
    statement: {
      fr: 'Quelle fraction est la plus grande ?',
      en: 'Which fraction is the largest?',
      pt: 'Qual é a maior fração?',
      ar: 'أي كسر هو الأكبر؟',
    },
    choices: [n('3/4'), n('2/3'), n('5/8'), n('1/2')],
    correctIndex: 0,
  },
  {
    id: 'dq4',
    statement: {
      fr: '5 kg de riz coûtent 2 000. Combien coûtent 8 kg ?',
      en: '5 kg of rice cost 2,000. How much do 8 kg cost?',
      pt: '5 kg de arroz custam 2 000. Quanto custam 8 kg?',
      ar: '5 كلغ من الأرز تكلّف 2000. كم تكلّف 8 كلغ؟',
    },
    choices: [n('3 000'), n('3 600'), n('4 000'), n('3 200')],
    correctIndex: 3,
  },
  {
    id: 'dq5',
    statement: {
      fr: 'Tous les médecins sont diplômés. Awa est médecin. Que peut-on conclure ?',
      en: 'All doctors are graduates. Awa is a doctor. What can we conclude?',
      pt: 'Todos os médicos são licenciados. A Awa é médica. O que se pode concluir?',
      ar: 'كل الأطباء حاصلون على شهادة. آوا طبيبة. ماذا نستنتج؟',
    },
    choices: [
      {
        fr: 'On ne peut rien conclure',
        en: 'Nothing can be concluded',
        pt: 'Nada se pode concluir',
        ar: 'لا يمكن استنتاج شيء',
      },
      {
        fr: 'Awa est diplômée',
        en: 'Awa is a graduate',
        pt: 'A Awa é licenciada',
        ar: 'آوا حاصلة على شهادة',
      },
      {
        fr: 'Awa n’est pas diplômée',
        en: 'Awa is not a graduate',
        pt: 'A Awa não é licenciada',
        ar: 'آوا غير حاصلة على شهادة',
      },
      {
        fr: 'Tous les diplômés sont médecins',
        en: 'All graduates are doctors',
        pt: 'Todos os licenciados são médicos',
        ar: 'كل حاملي الشهادات أطباء',
      },
    ],
    correctIndex: 1,
  },
  {
    id: 'dq6',
    statement: {
      fr: 'Un train part à 8 h 15 et arrive à 11 h 45. Quelle est la durée du trajet ?',
      en: 'A train leaves at 8:15 and arrives at 11:45. How long is the journey?',
      pt: 'Um comboio parte às 8 h 15 e chega às 11 h 45. Qual é a duração da viagem?',
      ar: 'يغادر قطار في الساعة 8:15 ويصل في 11:45. كم تدوم الرحلة؟',
    },
    choices: [n('3 h'), n('3 h 45'), n('3 h 30'), n('4 h')],
    correctIndex: 2,
  },
];
