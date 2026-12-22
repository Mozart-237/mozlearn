import type { DbModule, Migration, ModuleSeed, UserTable, ConflictStrategy } from './types';
import { module_a1 } from './wp_a1';
import { module_b1 } from './wp_b1';
import { module_b2 } from './wp_b2';
import { module_c1 } from './wp_c1';
import { module_c2 } from './wp_c2';
import { module_c3 } from './wp_c3';
import { module_d1 } from './wp_d1';
import { module_d2 } from './wp_d2';
import { module_e } from './wp_e';
import { module_f } from './wp_f';
import { module_g1 } from './wp_g1';
import { module_g2 } from './wp_g2';
import { module_g3 } from './wp_g3';
import { module_h } from './wp_h';
import { module_i } from './wp_i';
import { module_j } from './wp_j';
import { module_j2 } from './wp_j2';
import { module_l } from './wp_l';

export const MODULES: DbModule[] = [module_a1, module_b1, module_b2, module_c1, module_c2, module_c3, module_d1, module_d2, module_e, module_f, module_g1, module_g2, module_g3, module_h, module_i, module_j, module_j2, module_l, ];

export function moduleMigrations(modules: DbModule[] = MODULES): Migration[] {
  return modules.flatMap((m) => m.migrations);
}
export function moduleSeeds(modules: DbModule[] = MODULES): ModuleSeed[] {
  return modules.flatMap((m) => m.seeds);
}
export function moduleUserTables(modules: DbModule[] = MODULES): UserTable[] {
  return modules.flatMap((m) => m.userTables);
}
export function moduleConflicts(modules: DbModule[] = MODULES): Record<string, ConflictStrategy> {
  return Object.assign({}, ...modules.map((m) => m.conflicts));
}
