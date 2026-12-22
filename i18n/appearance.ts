import type { Lang } from './lang';

const fr = {
  appearance: {
    title: 'Apparence',
    intro: 'Choisis l’ambiance de MozLearn. Le changement est immédiat et mémorisé.',
    theme: 'Thème',
    system: 'Automatique',
    systemHint: 'Suit le réglage de ton téléphone',
    light: 'Clair',
    lightHint: 'Fond blanc, idéal en journée',
    dark: 'Sombre',
    darkHint: 'Repose les yeux le soir',
    motion: 'Mouvement',
    animations: 'Animations',
    animationsHint: 'Transitions, rebonds et confettis. Désactive-les pour économiser la batterie.',
    preview: 'Aperçu',
    previewTitle: 'Bravo, tu progresses !',
    previewBody: 'Voilà à quoi ressemblent tes cartes et tes boutons.',
    previewButton: 'Continuer',
    switchToLight: 'Passer en mode clair',
    switchToDark: 'Passer en mode sombre',
    openAppearance: 'Apparence',
    openAppearanceHint: 'Clair, sombre, animations',
  },
};

export type AppearanceMessages = typeof fr;

const en: AppearanceMessages = {
  appearance: {
    title: 'Appearance',
    intro: 'Pick the look of MozLearn. The change is instant and remembered.',
    theme: 'Theme',
    system: 'Automatic',
    systemHint: 'Follows your phone setting',
    light: 'Light',
    lightHint: 'White background, great in daylight',
    dark: 'Dark',
    darkHint: 'Easy on the eyes at night',
    motion: 'Motion',
    animations: 'Animations',
    animationsHint: 'Transitions, bounces and confetti. Turn off to save battery.',
    preview: 'Preview',
    previewTitle: 'Well done, you are improving!',
    previewBody: 'This is how your cards and buttons look.',
    previewButton: 'Continue',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    openAppearance: 'Appearance',
    openAppearanceHint: 'Light, dark, animations',
  },
};

const pt: AppearanceMessages = {
  appearance: {
    title: 'Aparência',
    intro: 'Escolhe o visual do MozLearn. A mudança é imediata e fica guardada.',
    theme: 'Tema',
    system: 'Automático',
    systemHint: 'Segue a definição do telemóvel',
    light: 'Claro',
    lightHint: 'Fundo branco, ideal de dia',
    dark: 'Escuro',
    darkHint: 'Descansa os olhos à noite',
    motion: 'Movimento',
    animations: 'Animações',
    animationsHint: 'Transições, saltos e confetes. Desativa para poupar bateria.',
    preview: 'Pré-visualização',
    previewTitle: 'Parabéns, estás a progredir!',
    previewBody: 'É assim que ficam os teus cartões e botões.',
    previewButton: 'Continuar',
    switchToLight: 'Mudar para o modo claro',
    switchToDark: 'Mudar para o modo escuro',
    openAppearance: 'Aparência',
    openAppearanceHint: 'Claro, escuro, animações',
  },
};

const ar: AppearanceMessages = {
  appearance: {
    title: 'المظهر',
    intro: 'اختر مظهر MozLearn. يتم التغيير فورًا ويُحفظ.',
    theme: 'السمة',
    system: 'تلقائي',
    systemHint: 'يتبع إعداد هاتفك',
    light: 'فاتح',
    lightHint: 'خلفية بيضاء، مناسب للنهار',
    dark: 'داكن',
    darkHint: 'مريح للعينين ليلًا',
    motion: 'الحركة',
    animations: 'الحركات',
    animationsHint: 'انتقالات وارتدادات وقصاصات ملوّنة. أوقفها لتوفير البطارية.',
    preview: 'معاينة',
    previewTitle: 'أحسنت، أنت تتقدّم!',
    previewBody: 'هكذا تبدو بطاقاتك وأزرارك.',
    previewButton: 'متابعة',
    switchToLight: 'التبديل إلى الوضع الفاتح',
    switchToDark: 'التبديل إلى الوضع الداكن',
    openAppearance: 'المظهر',
    openAppearanceHint: 'فاتح، داكن، حركات',
  },
};

export const appearanceMessages: Record<Lang, AppearanceMessages> = { fr, en, ar, pt };
