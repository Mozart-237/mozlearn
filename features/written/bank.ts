// Sujets d'exemple (tous « Exemple », non relus) et grilles génériques pédagogiques (non officielles, non relues).
// Aucun barème officiel ici : ceux-ci sont saisis par l'élève ou chargés depuis un pack (parseOfficialRubric).
type L = { fr: string; en: string };
export type PromptSeed = { id: string; skill: 'written' | 'oral'; kind: string; title: L; statement: L; words?: number; durationMin?: number; prepSec?: number; speakSec?: number };

export const PROMPT_SEEDS: PromptSeed[] = [
  { id: 'ex_diss_1', skill: 'written', kind: 'dissertation', durationMin: 120, title: { fr: 'Le travail et l’épanouissement', en: 'Work and fulfilment' },
    statement: { fr: 'Le travail est-il seulement un moyen de gagner sa vie ? Vous discuterez cette affirmation en vous appuyant sur des exemples.', en: 'Is work only a means of earning a living? Discuss, supporting your answer with examples.' } },
  { id: 'ex_diss_2', skill: 'written', kind: 'dissertation', durationMin: 120, title: { fr: 'Éducation et développement', en: 'Education and development' },
    statement: { fr: 'L’éducation est-elle le premier levier du développement d’un pays ? Discutez.', en: 'Is education the main lever of a country’s development? Discuss.' } },
  { id: 'ex_contr_1', skill: 'written', kind: 'contraction', words: 100, durationMin: 90, title: { fr: 'Contraction : texte à résumer', en: 'Text contraction' },
    statement: { fr: 'Collez ou saisissez un texte de votre choix, puis résumez-le dans le nombre de mots fixé (le nombre exact et la règle de décompte sont ceux de votre concours : réglez-les).', en: 'Paste or type a text of your choice, then summarise it within the word count you set (use your exam’s exact count and counting rule).' } },
  { id: 'ex_cult_1', skill: 'written', kind: 'culture', durationMin: 90, title: { fr: 'Culture générale : le numérique', en: 'General knowledge: digital life' },
    statement: { fr: 'Le numérique change-t-il notre manière d’apprendre ? Répondez par un développement structuré.', en: 'Is digital technology changing how we learn? Answer with a structured essay.' } },
  { id: 'ex_adm_1', skill: 'written', kind: 'admin', durationMin: 60, title: { fr: 'Rédaction administrative : note à la direction', en: 'Administrative writing: note to management' },
    statement: { fr: 'Rédigez une note de service à destination de votre responsable proposant une amélioration de l’accueil du public. Respectez les formes d’une note (objet, destinataire, date, corps, conclusion).', en: 'Write an internal note to your manager proposing an improvement to public reception. Respect note conventions (subject, recipient, date, body, conclusion).' } },
  { id: 'ex_comp_1', skill: 'written', kind: 'composition', durationMin: 120, title: { fr: 'Composition : un enjeu de société', en: 'Composition: a social issue' },
    statement: { fr: 'Choisissez un enjeu de société actuel et composez un texte argumenté avec introduction, développement et conclusion.', en: 'Choose a current social issue and compose an argued text with introduction, body and conclusion.' } },
  { id: 'ex_int_1', skill: 'oral', kind: 'interview', prepSec: 0, speakSec: 180, title: { fr: 'Présentez-vous et dites pourquoi ce concours', en: 'Introduce yourself and say why this exam' },
    statement: { fr: 'Présentez votre parcours et vos motivations pour ce concours.', en: 'Present your background and your motivation for this exam.' } },
  { id: 'ex_int_2', skill: 'oral', kind: 'interview', prepSec: 0, speakSec: 120, title: { fr: 'Forces et points à améliorer', en: 'Strengths and areas to improve' },
    statement: { fr: 'Quelles sont vos qualités principales et un point que vous travaillez ? Donnez un exemple concret.', en: 'What are your main strengths and one area you are working on? Give a concrete example.' } },
  { id: 'ex_int_3', skill: 'oral', kind: 'interview', prepSec: 0, speakSec: 120, title: { fr: 'Projet professionnel', en: 'Career plan' },
    statement: { fr: 'Comment vous voyez-vous dans cinq ans et que ferez-vous pour y arriver ?', en: 'Where do you see yourself in five years and how will you get there?' } },
  { id: 'ex_sit_1', skill: 'oral', kind: 'situation', prepSec: 120, speakSec: 180, title: { fr: 'Mise en situation : conflit dans une équipe', en: 'Scenario: conflict in a team' },
    statement: { fr: 'Deux collègues s’opposent sur la répartition d’une tâche urgente. Que faites-vous ? Justifiez vos décisions.', en: 'Two colleagues disagree over splitting an urgent task. What do you do? Justify your decisions.' } },
  { id: 'ex_sit_2', skill: 'oral', kind: 'situation', prepSec: 120, speakSec: 180, title: { fr: 'Mise en situation : usager mécontent', en: 'Scenario: unhappy user' },
    statement: { fr: 'Un usager conteste une décision devant vous. Comment réagissez-vous ?', en: 'A user disputes a decision in front of you. How do you react?' } },
  { id: 'ex_pres_1', skill: 'oral', kind: 'presentation', prepSec: 300, speakSec: 300, title: { fr: 'Exposé : un sujet de votre choix', en: 'Talk: a topic of your choice' },
    statement: { fr: 'Préparez puis présentez un exposé structuré sur un sujet d’actualité de votre choix.', en: 'Prepare then deliver a structured talk on a current topic of your choice.' } },
];

// Grilles génériques : critères (clé i18n crit_<key>) à poids égaux. Pédagogiques, NON officielles.
export const RUBRIC_SEEDS: { id: string; kind: string; keys: string[] }[] = [
  { id: 'g_dissertation', kind: 'dissertation', keys: ['ideas', 'structure', 'argumentation', 'language'] },
  { id: 'g_contraction', kind: 'contraction', keys: ['fidelity', 'length', 'rephrase', 'language'] },
  { id: 'g_culture', kind: 'culture', keys: ['ideas', 'argumentation', 'structure', 'language'] },
  { id: 'g_admin', kind: 'admin', keys: ['format', 'clarity', 'formality', 'language'] },
  { id: 'g_composition', kind: 'composition', keys: ['ideas', 'structure', 'style', 'language'] },
  { id: 'g_interview', kind: 'interview', keys: ['content', 'structure', 'delivery', 'composure'] },
  { id: 'g_situation', kind: 'situation', keys: ['content', 'argumentation', 'delivery', 'composure'] },
  { id: 'g_presentation', kind: 'presentation', keys: ['structure', 'clarity', 'delivery', 'content'] },
];
