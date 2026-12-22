// Lot b1 : index des documents d'annales ISE (métadonnées seulement). Les PDF NE sont PAS stockés dans l'application :
// ils iront dans des packs en ligne téléchargeables hors-ligne. url vide = à renseigner ; taille inconnue.
export type DocSeed = {
  id: string; exam: string; year: number; paper: string | null;
  kind: 'subject' | 'solution' | 'jury_report'; title: string; source: string; pages: string;
};
const S25 = 'ISE_CL_AS_2025_sujets.pdf';
const C25 = 'ISE_CL_AS_2025_corriges.pdf';
const C26 = 'Corriges_CL-AS_2026.pdf';
const J26 = 'ISE-CL-AS-2026_remarques-et-recommandations-du-jury-a-lissue-du-concours.pdf';
const X = 'INT:ISE-CL-AS';
export const DOCS: DocSeed[] = [
  { id: 'd_ise_2025_s_maths1', exam: X, year: 2025, paper: 'maths1', kind: 'subject', title: 'Sujet 2025 – 1ère composition de mathématiques', source: S25, pages: '1-5' },
  { id: 'd_ise_2025_s_og', exam: X, year: 2025, paper: 'og', kind: 'subject', title: 'Sujet 2025 – Ordre général', source: S25, pages: '6' },
  { id: 'd_ise_2025_s_maths2', exam: X, year: 2025, paper: 'maths2', kind: 'subject', title: 'Sujet 2025 – 2ème composition de mathématiques', source: S25, pages: '7-9' },
  { id: 'd_ise_2025_s_ct', exam: X, year: 2025, paper: 'contraction', kind: 'subject', title: 'Sujet 2025 – Contraction de texte', source: S25, pages: '10-14' },
  { id: 'd_ise_2025_c_maths1', exam: X, year: 2025, paper: 'maths1', kind: 'solution', title: 'Corrigé 2025 – 1ère composition de mathématiques', source: C25, pages: '1-12' },
  { id: 'd_ise_2025_c_maths2', exam: X, year: 2025, paper: 'maths2', kind: 'solution', title: 'Corrigé 2025 – 2ème composition de mathématiques', source: C25, pages: '13-18' },
  { id: 'd_ise_2026_c_maths1', exam: X, year: 2026, paper: 'maths1', kind: 'solution', title: 'Corrigé 2026 – 1ère composition de mathématiques', source: C26, pages: '1-11' },
  { id: 'd_ise_2026_c_maths2', exam: X, year: 2026, paper: 'maths2', kind: 'solution', title: 'Corrigé 2026 – 2ème composition de mathématiques', source: C26, pages: '12-17' },
  { id: 'd_ise_2026_jury', exam: X, year: 2026, paper: null, kind: 'jury_report', title: 'Remarques et recommandations du jury 2026 (toutes épreuves)', source: J26, pages: '1-8' },
];
