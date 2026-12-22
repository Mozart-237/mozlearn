// Avatars intégrés : emojis et formes SVG légères. Aucune image à télécharger.
export type AvatarTone = 'primary' | 'brand' | 'success' | 'warning' | 'danger';

export type AvatarDef =
  | { id: string; kind: 'emoji'; emoji: string; tone: AvatarTone }
  | { id: string; kind: 'shape'; shape: 'rings' | 'peaks' | 'dots' | 'wave'; tone: AvatarTone };

export const AVATARS: AvatarDef[] = [
  { id: 'e-sun', kind: 'emoji', emoji: '🌞', tone: 'warning' },
  { id: 'e-book', kind: 'emoji', emoji: '📚', tone: 'primary' },
  { id: 'e-rocket', kind: 'emoji', emoji: '🚀', tone: 'brand' },
  { id: 'e-owl', kind: 'emoji', emoji: '🦉', tone: 'primary' },
  { id: 'e-lion', kind: 'emoji', emoji: '🦁', tone: 'warning' },
  { id: 'e-star', kind: 'emoji', emoji: '⭐', tone: 'brand' },
  { id: 'e-leaf', kind: 'emoji', emoji: '🌿', tone: 'success' },
  { id: 'e-brain', kind: 'emoji', emoji: '🧠', tone: 'danger' },
  { id: 's-rings', kind: 'shape', shape: 'rings', tone: 'primary' },
  { id: 's-peaks', kind: 'shape', shape: 'peaks', tone: 'success' },
  { id: 's-dots', kind: 'shape', shape: 'dots', tone: 'brand' },
  { id: 's-wave', kind: 'shape', shape: 'wave', tone: 'danger' },
];

export const INITIALS_AVATAR = 'initials';

export function findAvatar(id: string | null): AvatarDef | null {
  return AVATARS.find((a) => a.id === id) ?? null;
}

// Valeur stockée dans users.avatar : un identifiant du catalogue, sinon les initiales
export function normalizeAvatar(value: string | null): string {
  return findAvatar(value) ? (value as string) : INITIALS_AVATAR;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = Array.from(parts[0])[0] ?? '?';
  const second = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? '') : '';
  return (first + second).toUpperCase();
}
