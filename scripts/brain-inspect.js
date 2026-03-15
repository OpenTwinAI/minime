/**
 * scripts/brain-inspect.js
 *
 * Print the fully assembled context that MiniMe would inject into the LLM.
 * Useful for seeing exactly what the agent knows before running it.
 *
 * Usage: node scripts/brain-inspect.js [--lobe <name>]
 */

import { assembleContext, inspectAllLobes, loadLobe } from '../gateway/context-loader.js';

const args = process.argv.slice(2);
const lobeFlag = args.indexOf('--lobe');
const lobeName = lobeFlag !== -1 ? args[lobeFlag + 1] : null;

if (lobeName) {
  // Inspect a single lobe
  const lobe = await loadLobe(lobeName);
  if (!lobe) {
    console.log(`Lobe '${lobeName}' is disabled or does not exist.`);
  } else {
    console.log(`\n── ${lobeName.toUpperCase()} LOBE ──`);
    console.log('Frontmatter:', lobe.frontmatter);
    console.log('\nContent:\n', lobe.content);
  }
} else {
  // Full brain status
  const lobes = await inspectAllLobes();
  console.log('\n── BRAIN STATUS ──\n');
  lobes.forEach(l => {
    const status = l.enabled ? '✓ enabled ' : '✗ revoked ';
    const sens   = `[${l.sensitivity ?? '?'}]`;
    const pers   = `[${l.persistence ?? '?'}]`;
    console.log(`  ${status} ${l.name.padEnd(14)} ${sens.padEnd(10)} ${pers}`);
  });

  // Assemble and show
  const order = ['identity', 'working', 'behavioral', 'semantic', 'episodic', 'professional'];
  const ctx = await assembleContext(order);
  console.log(`\n── ASSEMBLED CONTEXT (~${Math.round(ctx.length/4)} tokens) ──\n`);
  console.log(ctx);
}
