/**
 * scripts/brain-validate.js
 *
 * Check all lobe files for schema errors.
 * Run before committing brain changes.
 */

import { inspectAllLobes } from '../gateway/context-loader.js';

const REQUIRED_FIELDS = ['lobe', 'version', 'enabled', 'persistence', 'sensitivity'];

const lobes = await inspectAllLobes();
let errors = 0;

console.log('\n── BRAIN VALIDATION ──\n');

lobes.forEach(l => {
  const missing = REQUIRED_FIELDS.filter(f => l[f] === undefined);
  if (missing.length > 0) {
    console.log(`  ✗ ${l.name}: missing fields: ${missing.join(', ')}`);
    errors++;
  } else {
    console.log(`  ✓ ${l.name}`);
  }
});

console.log(`\n${errors === 0 ? '✅ All lobes valid' : `❌ ${errors} error(s) found`}\n`);
process.exit(errors > 0 ? 1 : 0);
