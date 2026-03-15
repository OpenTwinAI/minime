/**
 * permission-gate.js
 *
 * Intercepts every action intent before execution.
 * Routes to: auto-execute | ask-owner | block.
 *
 * An "action intent" is:
 * {
 *   action: 'email.send',
 *   target: 'james@acme.com',
 *   content: 'Hi James...',
 *   lobes_used: ['professional', 'episodic'],
 *   generated_at: ISO timestamp
 * }
 */

import fs from 'fs/promises';
import yaml from 'js-yaml';
import { appendAuditLog } from './audit-log.js';

const CONFIG_PATH = new URL('../config/permissions.yaml', import.meta.url).pathname;

async function loadPermissions() {
  const raw = await fs.readFile(CONFIG_PATH, 'utf-8');
  return yaml.load(raw);
}

/**
 * Resolve the permission level for a given action string (e.g. 'email.send')
 */
async function resolvePermission(action) {
  const config = await loadPermissions();

  // Check always_block list first
  if (config.always_block?.includes(action)) return 'block';

  // Parse channel.verb
  const [channel, verb] = action.split('.');
  return config[channel]?.[verb] ?? 'block'; // default to block if unknown
}

/**
 * Main gate function. Call this before executing any action.
 *
 * @param {object} intent - action intent object
 * @param {function} requestApproval - async fn that notifies owner and waits for response
 * @returns {{ approved: boolean, reason: string }}
 */
export async function gate(intent, requestApproval) {
  const level = await resolvePermission(intent.action);

  const logEntry = {
    timestamp: new Date().toISOString(),
    action: intent.action,
    target: intent.target,
    lobes_used: intent.lobes_used ?? [],
    permission_level: level,
  };

  if (level === 'block') {
    await appendAuditLog({ ...logEntry, outcome: 'blocked', reason: 'permission level: block' });
    return { approved: false, reason: `Action '${intent.action}' is permanently blocked.` };
  }

  if (level === 'auto') {
    await appendAuditLog({ ...logEntry, outcome: 'auto_approved' });
    return { approved: true, reason: 'auto-approved' };
  }

  if (level === 'ask') {
    // Ask owner for approval
    const ownerResponse = await requestApproval(intent);

    if (ownerResponse.approved) {
      await appendAuditLog({ ...logEntry, outcome: 'owner_approved', approved_by: 'owner' });
      return { approved: true, reason: 'owner approved' };
    } else {
      const reason = ownerResponse.timed_out ? 'timed_out' : 'owner_denied';
      await appendAuditLog({ ...logEntry, outcome: reason });
      return { approved: false, reason };
    }
  }

  // Fallback
  await appendAuditLog({ ...logEntry, outcome: 'blocked', reason: 'unknown permission level' });
  return { approved: false, reason: 'unknown permission level' };
}

export { resolvePermission };
