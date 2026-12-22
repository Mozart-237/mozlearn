// Lot c3 : convertisseur d'unités. Facteurs exacts (définitions SI / internationales) vers l'unité de base de chaque grandeur.
export type UnitDef = { id: string; symbol: string; factor: number };
export type Quantity = 'length' | 'mass' | 'area' | 'volume' | 'speed' | 'time' | 'data' | 'temperature';

export const QUANTITIES: Record<Quantity, { base: string; units: UnitDef[] }> = {
  length: { base: 'm', units: [
    { id: 'km', symbol: 'km', factor: 1000 }, { id: 'm', symbol: 'm', factor: 1 }, { id: 'cm', symbol: 'cm', factor: 0.01 }, { id: 'mm', symbol: 'mm', factor: 0.001 },
    { id: 'mi', symbol: 'mi', factor: 1609.344 }, { id: 'yd', symbol: 'yd', factor: 0.9144 }, { id: 'ft', symbol: 'ft', factor: 0.3048 }, { id: 'in', symbol: 'in', factor: 0.0254 },
    { id: 'nmi', symbol: 'nmi', factor: 1852 }] },
  mass: { base: 'kg', units: [
    { id: 't', symbol: 't', factor: 1000 }, { id: 'kg', symbol: 'kg', factor: 1 }, { id: 'g', symbol: 'g', factor: 0.001 }, { id: 'mg', symbol: 'mg', factor: 1e-6 },
    { id: 'lb', symbol: 'lb', factor: 0.45359237 }, { id: 'oz', symbol: 'oz', factor: 0.45359237 / 16 }] },
  area: { base: 'm²', units: [
    { id: 'km2', symbol: 'km²', factor: 1e6 }, { id: 'ha', symbol: 'ha', factor: 1e4 }, { id: 'm2', symbol: 'm²', factor: 1 }, { id: 'cm2', symbol: 'cm²', factor: 1e-4 },
    { id: 'mi2', symbol: 'mi²', factor: 1609.344 * 1609.344 }, { id: 'acre', symbol: 'acre', factor: 4046.8564224 }, { id: 'ft2', symbol: 'ft²', factor: 0.3048 * 0.3048 }, { id: 'in2', symbol: 'in²', factor: 0.0254 * 0.0254 }] },
  volume: { base: 'm³', units: [
    { id: 'm3', symbol: 'm³', factor: 1 }, { id: 'l', symbol: 'L', factor: 0.001 }, { id: 'ml', symbol: 'mL', factor: 1e-6 }, { id: 'cm3', symbol: 'cm³', factor: 1e-6 },
    { id: 'galus', symbol: 'gal US', factor: 0.003785411784 }, { id: 'cupus', symbol: 'cup US', factor: 0.0002365882365 }, { id: 'floz', symbol: 'fl oz US', factor: 0.0000295735295625 }] },
  speed: { base: 'm/s', units: [
    { id: 'ms', symbol: 'm/s', factor: 1 }, { id: 'kmh', symbol: 'km/h', factor: 1000 / 3600 }, { id: 'mph', symbol: 'mph', factor: 0.44704 },
    { id: 'kn', symbol: 'kn', factor: 1852 / 3600 }, { id: 'fts', symbol: 'ft/s', factor: 0.3048 }] },
  time: { base: 's', units: [
    { id: 'ms', symbol: 'ms', factor: 0.001 }, { id: 's', symbol: 's', factor: 1 }, { id: 'min', symbol: 'min', factor: 60 }, { id: 'h', symbol: 'h', factor: 3600 },
    { id: 'd', symbol: 'd', factor: 86400 }, { id: 'wk', symbol: 'wk', factor: 604800 }] },
  data: { base: 'B', units: [
    { id: 'bit', symbol: 'bit', factor: 0.125 }, { id: 'b', symbol: 'B', factor: 1 }, { id: 'kb', symbol: 'kB', factor: 1e3 }, { id: 'mb', symbol: 'MB', factor: 1e6 },
    { id: 'gb', symbol: 'GB', factor: 1e9 }, { id: 'tb', symbol: 'TB', factor: 1e12 }, { id: 'kib', symbol: 'KiB', factor: 1024 }, { id: 'mib', symbol: 'MiB', factor: 1024 ** 2 },
    { id: 'gib', symbol: 'GiB', factor: 1024 ** 3 }] },
  temperature: { base: 'K', units: [
    { id: 'c', symbol: '°C', factor: 1 }, { id: 'f', symbol: '°F', factor: 1 }, { id: 'k', symbol: 'K', factor: 1 }] },
};
export const QUANTITY_LIST = Object.keys(QUANTITIES) as Quantity[];

const toKelvin = (u: string, v: number) => (u === 'c' ? v + 273.15 : u === 'f' ? ((v - 32) * 5) / 9 + 273.15 : v);
const fromKelvin = (u: string, k: number) => (u === 'c' ? k - 273.15 : u === 'f' ? ((k - 273.15) * 9) / 5 + 32 : k);

export function convert(q: Quantity, from: string, to: string, value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const units = QUANTITIES[q].units;
  const a = units.find((u) => u.id === from), b = units.find((u) => u.id === to);
  if (!a || !b) return null;
  if (q === 'temperature') {
    const k = toKelvin(from, value);
    if (k < -1e-9) return null; // en dessous du zéro absolu
    return fromKelvin(to, k);
  }
  return (value * a.factor) / b.factor;
}

export function formatValue(v: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e12 || a < 1e-6) return Number(v.toPrecision(10)).toExponential().replace('e+', 'e');
  return String(Number(v.toPrecision(10)));
}
