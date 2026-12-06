import type { Lang } from '../../i18n';

export type CountrySeed = {
  iso2: string;
  fr: string;
  en: string;
  lang: Lang;
  phone: string;
};

export const COUNTRIES: CountrySeed[] = [
  { iso2: 'ZA', fr: 'Afrique du Sud', en: 'South Africa', lang: 'en', phone: '27' },
  { iso2: 'DZ', fr: 'Algérie', en: 'Algeria', lang: 'ar', phone: '213' },
  { iso2: 'AO', fr: 'Angola', en: 'Angola', lang: 'pt', phone: '244' },
  { iso2: 'BJ', fr: 'Bénin', en: 'Benin', lang: 'fr', phone: '229' },
  { iso2: 'BW', fr: 'Botswana', en: 'Botswana', lang: 'en', phone: '267' },
  { iso2: 'BF', fr: 'Burkina Faso', en: 'Burkina Faso', lang: 'fr', phone: '226' },
  { iso2: 'BI', fr: 'Burundi', en: 'Burundi', lang: 'fr', phone: '257' },
  { iso2: 'CM', fr: 'Cameroun', en: 'Cameroon', lang: 'fr', phone: '237' },
  { iso2: 'CV', fr: 'Cap-Vert', en: 'Cape Verde', lang: 'pt', phone: '238' },
  { iso2: 'KM', fr: 'Comores', en: 'Comoros', lang: 'fr', phone: '269' },
  { iso2: 'CG', fr: 'Congo', en: 'Republic of the Congo', lang: 'fr', phone: '242' },
  { iso2: 'CI', fr: 'Côte d’Ivoire', en: 'Ivory Coast', lang: 'fr', phone: '225' },
  { iso2: 'DJ', fr: 'Djibouti', en: 'Djibouti', lang: 'fr', phone: '253' },
  { iso2: 'EG', fr: 'Égypte', en: 'Egypt', lang: 'ar', phone: '20' },
  { iso2: 'ER', fr: 'Érythrée', en: 'Eritrea', lang: 'en', phone: '291' },
  { iso2: 'SZ', fr: 'Eswatini', en: 'Eswatini', lang: 'en', phone: '268' },
  { iso2: 'ET', fr: 'Éthiopie', en: 'Ethiopia', lang: 'en', phone: '251' },
  { iso2: 'GA', fr: 'Gabon', en: 'Gabon', lang: 'fr', phone: '241' },
  { iso2: 'GM', fr: 'Gambie', en: 'Gambia', lang: 'en', phone: '220' },
  { iso2: 'GH', fr: 'Ghana', en: 'Ghana', lang: 'en', phone: '233' },
  { iso2: 'GN', fr: 'Guinée', en: 'Guinea', lang: 'fr', phone: '224' },
  { iso2: 'GW', fr: 'Guinée-Bissau', en: 'Guinea-Bissau', lang: 'pt', phone: '245' },
  { iso2: 'GQ', fr: 'Guinée équatoriale', en: 'Equatorial Guinea', lang: 'fr', phone: '240' },
  { iso2: 'KE', fr: 'Kenya', en: 'Kenya', lang: 'en', phone: '254' },
  { iso2: 'LS', fr: 'Lesotho', en: 'Lesotho', lang: 'en', phone: '266' },
  { iso2: 'LR', fr: 'Libéria', en: 'Liberia', lang: 'en', phone: '231' },
  { iso2: 'LY', fr: 'Libye', en: 'Libya', lang: 'ar', phone: '218' },
  { iso2: 'MG', fr: 'Madagascar', en: 'Madagascar', lang: 'fr', phone: '261' },
  { iso2: 'MW', fr: 'Malawi', en: 'Malawi', lang: 'en', phone: '265' },
  { iso2: 'ML', fr: 'Mali', en: 'Mali', lang: 'fr', phone: '223' },
  { iso2: 'MA', fr: 'Maroc', en: 'Morocco', lang: 'ar', phone: '212' },
  { iso2: 'MU', fr: 'Maurice', en: 'Mauritius', lang: 'en', phone: '230' },
  { iso2: 'MR', fr: 'Mauritanie', en: 'Mauritania', lang: 'ar', phone: '222' },
  { iso2: 'MZ', fr: 'Mozambique', en: 'Mozambique', lang: 'pt', phone: '258' },
  { iso2: 'NA', fr: 'Namibie', en: 'Namibia', lang: 'en', phone: '264' },
  { iso2: 'NE', fr: 'Niger', en: 'Niger', lang: 'fr', phone: '227' },
  { iso2: 'NG', fr: 'Nigéria', en: 'Nigeria', lang: 'en', phone: '234' },
  { iso2: 'UG', fr: 'Ouganda', en: 'Uganda', lang: 'en', phone: '256' },
  { iso2: 'CD', fr: 'RD Congo', en: 'DR Congo', lang: 'fr', phone: '243' },
  { iso2: 'CF', fr: 'République centrafricaine', en: 'Central African Republic', lang: 'fr', phone: '236' },
  { iso2: 'RW', fr: 'Rwanda', en: 'Rwanda', lang: 'fr', phone: '250' },
  { iso2: 'ST', fr: 'Sao Tomé-et-Principe', en: 'São Tomé and Príncipe', lang: 'pt', phone: '239' },
  { iso2: 'SN', fr: 'Sénégal', en: 'Senegal', lang: 'fr', phone: '221' },
  { iso2: 'SC', fr: 'Seychelles', en: 'Seychelles', lang: 'en', phone: '248' },
  { iso2: 'SL', fr: 'Sierra Leone', en: 'Sierra Leone', lang: 'en', phone: '232' },
  { iso2: 'SO', fr: 'Somalie', en: 'Somalia', lang: 'ar', phone: '252' },
  { iso2: 'SD', fr: 'Soudan', en: 'Sudan', lang: 'ar', phone: '249' },
  { iso2: 'SS', fr: 'Soudan du Sud', en: 'South Sudan', lang: 'en', phone: '211' },
  { iso2: 'TZ', fr: 'Tanzanie', en: 'Tanzania', lang: 'en', phone: '255' },
  { iso2: 'TD', fr: 'Tchad', en: 'Chad', lang: 'fr', phone: '235' },
  { iso2: 'TG', fr: 'Togo', en: 'Togo', lang: 'fr', phone: '228' },
  { iso2: 'TN', fr: 'Tunisie', en: 'Tunisia', lang: 'ar', phone: '216' },
  { iso2: 'ZM', fr: 'Zambie', en: 'Zambia', lang: 'en', phone: '260' },
  { iso2: 'ZW', fr: 'Zimbabwe', en: 'Zimbabwe', lang: 'en', phone: '263' },
];

export const DEMO_COUNTRY: CountrySeed = {
  iso2: 'ZZ',
  fr: 'Pays de démonstration',
  en: 'Demo country',
  lang: 'fr',
  phone: '',
};
