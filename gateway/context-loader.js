/**
 * context-loader.js
 *
 * Reads all enabled brain lobes and assembles them into a single
 * system prompt string to inject into the LLM context.
 *
 * Design goals:
 * - Revoked lobes (enabled: false) are NEVER included
 * - Session lobes (working) are always fresh from disk
 * - Each lobe is clearly labelled in the assembled prompt
 * - Total token budget is respected (truncate episodic if over limit)
 */

import fs from 'fs/promises';
import path from 'path';
import yaml from 'js-yaml';

const BRAIN_DIR = new URL('../brain/', import.meta.url).pathname;

/**
 * Parse a lobe markdown file into { frontmatter, content }
 */
async function parseLobe(lobePath) {
  const raw = await fs.readFile(lobePath, 'utf-8');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`Invalid lobe format: ${lobePath}`);
  const frontmatter = yaml.load(match[1]);
  const content = match[2].trim();
  return { frontmatter, content };
}

/**
 * Load a single lobe by name. Returns null if disabled or missing.
 */
export async function loadLobe(lobeName) {
  const lobePath = path.join(BRAIN_DIR, lobeName, 'lobe.md');
  try {
    const { frontmatter, content } = await parseLobe(lobePath);
    if (!frontmatter.enabled) return null;
    return { name: lobeName, frontmatter, content };
  } catch {
    return null;
  }
}

/**
 * Assemble all enabled lobes into a system prompt string.
 * @param {string[]} order - lobe names in priority order
 * @returns {string} assembled system prompt preamble
 */
export async function assembleContext(order) {
  const sections = [];

  for (const lobeName of order) {
    const lobe = await loadLobe(lobeName);
    if (!lobe) continue;

    sections.push(
      `\n## [${lobeName.toUpperCase()} CONTEXT]\n${lobe.content}`
    );
  }

  if (sections.length === 0) {
    throw new Error('No lobes loaded — identity lobe must always be enabled');
  }

  return [
    'You are MiniMe, a personal AI agent acting on behalf of your owner.',
    'Use the context below to understand who your owner is and how to represent them.',
    'Always identify yourself as an AI assistant — never claim to be a human.',
    ...sections,
    '\n## [END OF CONTEXT]',
  ].join('\n');
}

/**
 * Inspect: return metadata for all lobes (enabled and disabled)
 */
export async function inspectAllLobes() {
  const lobeNames = await fs.readdir(BRAIN_DIR);
  const results = [];

  for (const name of lobeNames) {
    const lobePath = path.join(BRAIN_DIR, name, 'lobe.md');
    try {
      const { frontmatter } = await parseLobe(lobePath);
      results.push({ name, ...frontmatter });
    } catch {
      // skip non-lobe dirs
    }
  }

  return results;
}

/**
 * Revoke a lobe: set enabled: false in frontmatter, preserve content.
 */
export async function revokeLobe(lobeName) {
  const lobePath = path.join(BRAIN_DIR, lobeName, 'lobe.md');
  const raw = await fs.readFile(lobePath, 'utf-8');
  const updated = raw.replace(/^(enabled:\s*)true/m, '$1false');
  await fs.writeFile(lobePath, updated, 'utf-8');
}

/**
 * Restore a lobe: set enabled: true in frontmatter.
 */
export async function restoreLobe(lobeName) {
  const lobePath = path.join(BRAIN_DIR, lobeName, 'lobe.md');
  const raw = await fs.readFile(lobePath, 'utf-8');
  const updated = raw.replace(/^(enabled:\s*)false/m, '$1true');
  await fs.writeFile(lobePath, updated, 'utf-8');
}
