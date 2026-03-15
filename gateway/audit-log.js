/**
 * audit-log.js
 *
 * Append-only audit log. Every action MiniMe takes or attempts is recorded.
 * Format: newline-delimited JSON (JSONL) — easy to grep, easy to stream.
 *
 * Never delete or modify existing entries. This is the source of truth
 * for what MiniMe has done on your behalf.
 */

import fs from 'fs/promises';
import path from 'path';

const LOG_DIR = new URL('../logs/', import.meta.url).pathname;
const LOG_FILE = path.join(LOG_DIR, 'audit.jsonl');

/**
 * Append a single entry to the audit log.
 * @param {object} entry - any serialisable object
 */
export async function appendAuditLog(entry) {
  await fs.mkdir(LOG_DIR, { recursive: true });
  const line = JSON.stringify({ ...entry, logged_at: new Date().toISOString() }) + '\n';
  await fs.appendFile(LOG_FILE, line, 'utf-8');
}

/**
 * Read all log entries. Returns array of parsed objects.
 */
export async function readAuditLog() {
  try {
    const raw = await fs.readFile(LOG_FILE, 'utf-8');
    return raw
      .trim()
      .split('\n')
      .filter(Boolean)
      .map(line => JSON.parse(line));
  } catch {
    return [];
  }
}

/**
 * Get the N most recent log entries.
 */
export async function recentActions(n = 20) {
  const all = await readAuditLog();
  return all.slice(-n).reverse();
}
