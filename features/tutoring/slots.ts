// Créneaux (logique pure) : lecture « AAAA-MM-JJ » + « HH:MM » en heure locale, affichage simple.
export function parseSlot(date: string, time: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim()); const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) return null;
  const [y, mo, da, h, mi] = [Number(d[1]), Number(d[2]), Number(d[3]), Number(t[1]), Number(t[2])];
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59) return null;
  const x = new Date(y, mo - 1, da, h, mi, 0, 0);
  return x.getFullYear() === y && x.getMonth() === mo - 1 && x.getDate() === da ? x.getTime() : null;
}
const p2 = (n: number) => String(n).padStart(2, '0');
export function formatSlot(ms: number): string {
  const x = new Date(ms);
  return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())} ${p2(x.getHours())}:${p2(x.getMinutes())}`;
}
