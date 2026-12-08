import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseSkillFrontmatter, resolveSafeSkillPath } from './skillValidator.js';
import { skillCache } from './skillCache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_SKILLS_ROOT = path.resolve(__dirname, '../../../skills');

/**
 * Level 1: Discover skill metadata (name & description) without loading full markdown instructions.
 */
export async function discoverSkillCatalog(skillsRoot = DEFAULT_SKILLS_ROOT) {
  const cached = skillCache.get(`catalog:${skillsRoot}`);
  if (cached) return cached;

  const entries = await fs.readdir(skillsRoot, { withFileTypes: true });
  const catalog = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      const skillFile = resolveSafeSkillPath(skillsRoot, entry.name, 'SKILL.md');
      const raw = await fs.readFile(skillFile, 'utf8');
      const parsed = parseSkillFrontmatter(raw);
      catalog.push({
        name: parsed.name,
        description: parsed.description,
      });
    } catch {
      // Skip malformed directories rather than crashing skill discovery
    }
  }

  catalog.sort((a, b) => a.name.localeCompare(b.name));
  skillCache.set(`catalog:${skillsRoot}`, catalog);
  return catalog;
}

/**
 * Level 2: Load full SKILL.md instructions for an explicitly activated skill.
 */
export async function loadSkillInstructions(skillName, skillsRoot = DEFAULT_SKILLS_ROOT) {
  const cacheKey = `skill:${skillsRoot}:${skillName}`;
  const cached = skillCache.get(cacheKey);
  if (cached) return cached;

  const skillFile = resolveSafeSkillPath(skillsRoot, skillName, 'SKILL.md');
  const raw = await fs.readFile(skillFile, 'utf8');
  const parsed = parseSkillFrontmatter(raw);

  const result = {
    name: parsed.name,
    description: parsed.description,
    instructions: parsed.body,
  };
  skillCache.set(cacheKey, result);
  return result;
}

/**
 * Level 3: Load optional supporting reference file inside an approved skill directory.
 */
export async function loadSkillResource(skillName, relativePath, skillsRoot = DEFAULT_SKILLS_ROOT) {
  if (!relativePath || relativePath.includes('..')) {
    throw new Error('Invalid relative skill resource path');
  }
  const allowedPrefixes = ['references/', 'schemas/', 'examples/'];
  if (!allowedPrefixes.some((p) => relativePath.startsWith(p))) {
    throw new Error('Skill resource must reside under references/, schemas/, or examples/');
  }
  const target = resolveSafeSkillPath(skillsRoot, skillName, relativePath);
  return fs.readFile(target, 'utf8');
}
