// Régénère data/packs/ise-demo.pack.json à partir de data/packs/iseDemo.ts et data/seed/qcmIse.ts.
// Usage : node --experimental-strip-types --no-warnings --import ./tests/register.mjs scripts/build-demo-pack.mjs
import { writeFileSync } from 'node:fs';
const { buildIseDemoPack } = await import('../data/packs/iseDemo.ts');
writeFileSync('data/packs/ise-demo.pack.json', JSON.stringify(buildIseDemoPack(), null, 1) + '\n');
console.log('data/packs/ise-demo.pack.json écrit');
