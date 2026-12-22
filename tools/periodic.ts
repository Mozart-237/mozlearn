// Lot c3 : tableau périodique. Numéro, symbole, nom (fr/en), masse atomique, famille.
// Masse : « standard » = masse atomique standard abrégée IUPAC (u) ; « number » = nombre de masse de l'isotope le plus stable
// (éléments sans isotope stable) ; « none » = non renseignée ici (éléments superlourds : aucune valeur reprise faute de certitude).
export type Family = 'alkali' | 'alkaline' | 'transition' | 'post' | 'metalloid' | 'nonmetal' | 'halogen' | 'noble' | 'lanthanide' | 'actinide' | 'unknown';
export type MassKind = 'standard' | 'number' | 'none';
export type Element = { z: number; sym: string; fr: string; en: string; mass: number | null; massKind: MassKind; family: Family };

// z|symbole|français|anglais|masse (préfixe # = nombre de masse, - = aucune)
const RAW = `1|H|Hydrogène|Hydrogen|1.008
2|He|Hélium|Helium|4.0026
3|Li|Lithium|Lithium|6.94
4|Be|Béryllium|Beryllium|9.0122
5|B|Bore|Boron|10.81
6|C|Carbone|Carbon|12.011
7|N|Azote|Nitrogen|14.007
8|O|Oxygène|Oxygen|15.999
9|F|Fluor|Fluorine|18.998
10|Ne|Néon|Neon|20.180
11|Na|Sodium|Sodium|22.990
12|Mg|Magnésium|Magnesium|24.305
13|Al|Aluminium|Aluminium|26.982
14|Si|Silicium|Silicon|28.085
15|P|Phosphore|Phosphorus|30.974
16|S|Soufre|Sulfur|32.06
17|Cl|Chlore|Chlorine|35.45
18|Ar|Argon|Argon|39.948
19|K|Potassium|Potassium|39.098
20|Ca|Calcium|Calcium|40.078
21|Sc|Scandium|Scandium|44.956
22|Ti|Titane|Titanium|47.867
23|V|Vanadium|Vanadium|50.942
24|Cr|Chrome|Chromium|51.996
25|Mn|Manganèse|Manganese|54.938
26|Fe|Fer|Iron|55.845
27|Co|Cobalt|Cobalt|58.933
28|Ni|Nickel|Nickel|58.693
29|Cu|Cuivre|Copper|63.546
30|Zn|Zinc|Zinc|65.38
31|Ga|Gallium|Gallium|69.723
32|Ge|Germanium|Germanium|72.630
33|As|Arsenic|Arsenic|74.922
34|Se|Sélénium|Selenium|78.971
35|Br|Brome|Bromine|79.904
36|Kr|Krypton|Krypton|83.798
37|Rb|Rubidium|Rubidium|85.468
38|Sr|Strontium|Strontium|87.62
39|Y|Yttrium|Yttrium|88.906
40|Zr|Zirconium|Zirconium|91.224
41|Nb|Niobium|Niobium|92.906
42|Mo|Molybdène|Molybdenum|95.95
43|Tc|Technétium|Technetium|#98
44|Ru|Ruthénium|Ruthenium|101.07
45|Rh|Rhodium|Rhodium|102.91
46|Pd|Palladium|Palladium|106.42
47|Ag|Argent|Silver|107.87
48|Cd|Cadmium|Cadmium|112.41
49|In|Indium|Indium|114.82
50|Sn|Étain|Tin|118.71
51|Sb|Antimoine|Antimony|121.76
52|Te|Tellure|Tellurium|127.60
53|I|Iode|Iodine|126.90
54|Xe|Xénon|Xenon|131.29
55|Cs|Césium|Caesium|132.91
56|Ba|Baryum|Barium|137.33
57|La|Lanthane|Lanthanum|138.91
58|Ce|Cérium|Cerium|140.12
59|Pr|Praséodyme|Praseodymium|140.91
60|Nd|Néodyme|Neodymium|144.24
61|Pm|Prométhium|Promethium|#145
62|Sm|Samarium|Samarium|150.36
63|Eu|Europium|Europium|151.96
64|Gd|Gadolinium|Gadolinium|157.25
65|Tb|Terbium|Terbium|158.93
66|Dy|Dysprosium|Dysprosium|162.50
67|Ho|Holmium|Holmium|164.93
68|Er|Erbium|Erbium|167.26
69|Tm|Thulium|Thulium|168.93
70|Yb|Ytterbium|Ytterbium|173.05
71|Lu|Lutécium|Lutetium|174.97
72|Hf|Hafnium|Hafnium|178.49
73|Ta|Tantale|Tantalum|180.95
74|W|Tungstène|Tungsten|183.84
75|Re|Rhénium|Rhenium|186.21
76|Os|Osmium|Osmium|190.23
77|Ir|Iridium|Iridium|192.22
78|Pt|Platine|Platinum|195.08
79|Au|Or|Gold|196.97
80|Hg|Mercure|Mercury|200.59
81|Tl|Thallium|Thallium|204.38
82|Pb|Plomb|Lead|207.2
83|Bi|Bismuth|Bismuth|208.98
84|Po|Polonium|Polonium|#209
85|At|Astate|Astatine|#210
86|Rn|Radon|Radon|#222
87|Fr|Francium|Francium|#223
88|Ra|Radium|Radium|#226
89|Ac|Actinium|Actinium|#227
90|Th|Thorium|Thorium|232.04
91|Pa|Protactinium|Protactinium|231.04
92|U|Uranium|Uranium|238.03
93|Np|Neptunium|Neptunium|#237
94|Pu|Plutonium|Plutonium|#244
95|Am|Américium|Americium|#243
96|Cm|Curium|Curium|#247
97|Bk|Berkélium|Berkelium|#247
98|Cf|Californium|Californium|#251
99|Es|Einsteinium|Einsteinium|#252
100|Fm|Fermium|Fermium|#257
101|Md|Mendélévium|Mendelevium|#258
102|No|Nobélium|Nobelium|#259
103|Lr|Lawrencium|Lawrencium|-
104|Rf|Rutherfordium|Rutherfordium|-
105|Db|Dubnium|Dubnium|-
106|Sg|Seaborgium|Seaborgium|-
107|Bh|Bohrium|Bohrium|-
108|Hs|Hassium|Hassium|-
109|Mt|Meitnérium|Meitnerium|-
110|Ds|Darmstadtium|Darmstadtium|-
111|Rg|Roentgenium|Roentgenium|-
112|Cn|Copernicium|Copernicium|-
113|Nh|Nihonium|Nihonium|-
114|Fl|Flérovium|Flerovium|-
115|Mc|Moscovium|Moscovium|-
116|Lv|Livermorium|Livermorium|-
117|Ts|Tennesse|Tennessine|-
118|Og|Oganesson|Oganesson|-`;

const SETS: Record<string, Family> = {};
const put = (f: Family, syms: string) => syms.split(' ').forEach((s) => { SETS[s] = f; });
put('alkali', 'Li Na K Rb Cs Fr'); put('alkaline', 'Be Mg Ca Sr Ba Ra');
put('metalloid', 'B Si Ge As Sb Te'); put('nonmetal', 'H C N O P S Se');
put('halogen', 'F Cl Br I At'); put('noble', 'He Ne Ar Kr Xe Rn');
put('post', 'Al Ga In Sn Tl Pb Bi Po');

function familyOf(z: number, sym: string): Family {
  if (SETS[sym]) return SETS[sym];
  if (z >= 57 && z <= 71) return 'lanthanide';
  if (z >= 89 && z <= 103) return 'actinide';
  if (z >= 109) return 'unknown';
  return 'transition';
}

export const ELEMENTS: Element[] = RAW.split('\n').map((line) => {
  const [zs, sym, fr, en, m] = line.split('|');
  const z = Number(zs);
  const massKind: MassKind = m === '-' ? 'none' : m.startsWith('#') ? 'number' : 'standard';
  const mass = massKind === 'none' ? null : Number(m.replace('#', ''));
  return { z, sym, fr, en, mass, massKind, family: familyOf(z, sym) };
});

export const FAMILIES: Family[] = ['alkali', 'alkaline', 'transition', 'post', 'metalloid', 'nonmetal', 'halogen', 'noble', 'lanthanide', 'actinide', 'unknown'];

const PERIOD_END = [2, 10, 18, 36, 54, 86, 118];
export function periodOf(z: number): number { return PERIOD_END.findIndex((e) => z <= e) + 1; }

/** Position dans la grille standard : f-block (lanthanides/actinides) sur deux rangées séparées (row 8 et 9). */
export function gridPos(z: number): { row: number; col: number } {
  const p = periodOf(z);
  const start = p === 1 ? 1 : PERIOD_END[p - 2] + 1;
  const i = z - start; // rang dans la période
  if (p === 1) return { row: 1, col: i === 0 ? 1 : 18 };
  if (p <= 3) return { row: p, col: i < 2 ? i + 1 : i + 11 };
  if (p <= 5) return { row: p, col: i + 1 };
  if (i < 2) return { row: p, col: i + 1 };
  if (i < 17) return { row: p === 6 ? 8 : 9, col: i + 1 }; // f-block : 15 éléments (57-71 ; 89-103), cols 3..17
  return { row: p, col: i - 17 + 4 };
}

export function searchElements(q: string): Element[] {
  const s = q.trim().toLowerCase();
  if (!s) return ELEMENTS;
  const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const n = norm(s);
  return ELEMENTS.filter((e) => String(e.z) === s || e.sym.toLowerCase() === s || norm(e.fr).includes(n) || norm(e.en).includes(n));
}
