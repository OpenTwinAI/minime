/**
 * gateway/index.js
 *
 * MiniMe gateway entry point.
 * Initialises the brain, validates config, and starts the agent loop.
 *
 * Phase 1 scope: brain loading + permission gate wiring.
 * Channel skills (email, SMS, etc.) are added in Phase 3.
 */

import { assembleContext, inspectAllLobes } from './context-loader.js';
import { gate } from './permission-gate.js';
import { recentActions } from './audit-log.js';

async function startup() {
  console.log('\n🦞 MiniMe starting up...\n');

  // 1. Inspect brain
  const lobes = await inspectAllLobes();
  const enabled = lobes.filter(l => l.enabled);
  const revoked = lobes.filter(l => !l.enabled);

  console.log(`Brain lobes: ${enabled.length} enabled, ${revoked.length} revoked`);
  enabled.forEach(l => console.log(`  ✓ ${l.name} [${l.persistence}]`));
  if (revoked.length > 0) {
    revoked.forEach(l => console.log(`  ✗ ${l.name} [revoked]`));
  }

  // 2. Assemble context (validates the brain is readable)
  const assemblyOrder = ['identity', 'working', 'behavioral', 'semantic', 'episodic', 'professional'];
  const context = await assembleContext(assemblyOrder);
  const tokenEstimate = Math.round(context.length / 4);
  console.log(`\nContext assembled: ~${tokenEstimate} tokens`);

  // 3. Show recent audit log
  const recent = await recentActions(5);
  if (recent.length > 0) {
    console.log(`\nLast ${recent.length} actions:`);
    recent.forEach(a => console.log(`  [${a.outcome}] ${a.action} → ${a.target ?? 'n/a'}`));
  } else {
    console.log('\nNo prior actions logged.');
  }

  console.log('\n✅ MiniMe ready. Context brain loaded, permission gate active.\n');
  return context;
}

startup().catch(console.error);
