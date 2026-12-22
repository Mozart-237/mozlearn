// Verrou de session : un profil protégé par PIN doit être déverrouillé une fois par ouverture de l'application.
const unlocked = new Set<string>();
export const isUnlocked = (userId: string): boolean => unlocked.has(userId);
export const markUnlocked = (userId: string): void => { unlocked.add(userId); };
export const clearUnlocked = (): void => { unlocked.clear(); };
