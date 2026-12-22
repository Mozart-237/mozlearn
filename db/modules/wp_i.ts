import type { DbModule } from './types';
import { MIGRATION_150_I, MIGRATION_151_I } from '../../features/payments/schema';
import { EXAMPLE_PLANS } from '../../features/payments/logic';

// Lot i (monétisation et paiements). Versions de migration réservées : 150 à 159.
// Seul seed : plans « Exemple — à remplacer » SANS prix. Aucun prix, offre ni remise n'est inventé.
export const module_i: DbModule = {
  id: 'i',
  migrations: [{ version: 150, sql: MIGRATION_150_I }, { version: 151, sql: MIGRATION_151_I }],
  seeds: [
    { id: 'i_example_plans', version: 1, run: async (db) => {
      for (const p of EXAMPLE_PLANS) {
        await db.runAsync(
          `INSERT INTO i_plans (id, code, kind, title, price_amount, price_currency, example, source, fetched_at) VALUES (?,?,?,?,NULL,NULL,1,'example',0)
           ON CONFLICT(id) DO UPDATE SET title = excluded.title, kind = excluded.kind, code = excluded.code`, [p.id, p.code, p.kind, p.title]);
      }
    } },
  ],
  userTables: [
    { table: 'i_fraud', where: 'user_id = ?' },
    { table: 'i_promos', where: 'user_id = ?' },
    { table: 'i_queue', where: 'user_id = ?' },
    { table: 'i_refunds', where: 'user_id = ?' },
    { table: 'i_receipts', where: 'user_id = ?' },
    { table: 'i_payment_events', where: 'payment_id IN (SELECT id FROM i_payments WHERE user_id = ?)' },
    { table: 'i_payments', where: 'user_id = ?' },
  ],
  conflicts: { i_payment: 'server_wins', i_receipt: 'server_wins', i_refund: 'server_wins', i_promo: 'server_wins' },
};
