// Applique les migrations sans démarrer le serveur : node scripts/migrate.mjs [chemin.db]
import { openDb, migrate } from '../src/db.mjs';

const path = process.argv[2] || process.env.DB_PATH || './data/mozlearn.db';
const db = openDb(path);
console.log(JSON.stringify({ msg: 'migrate.done', schemaVersion: migrate(db) }));
db.close();
