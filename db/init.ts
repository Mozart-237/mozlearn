import { getDatabase } from './client';
import { seedIfNeeded } from './seed';

// À appeler une seule fois, au démarrage de l'application
export async function initDatabase() {
  const db = await getDatabase();
  await seedIfNeeded(db);
  return db;
}
