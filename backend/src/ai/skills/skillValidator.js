import path from 'path';

export function parseSkillFrontmatter(markdownContent = '') {
  const normalized = String(markdownContent).replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    throw new Error('SKILL.md is missing valid YAML frontmatter');
  }

  const frontmatterRaw = match[1];
  const body = match[2].trim();
  const meta = {};

  for (const line of frontmatterRaw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    let val = trimmed.slice(colonIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    meta[key] = val;
  }

  if (!meta.name || !/^[a-z0-9-]+$/.test(meta.name)) {
    throw new Error('SKILL.md frontmatter requires a valid kebab-case "name"');
  }
  if (!meta.description || meta.description.length < 10) {
    throw new Error('SKILL.md frontmatter requires a descriptive "description"');
  }

  return {
    name: meta.name,
    description: meta.description,
    body,
  };
}

export function resolveSafeSkillPath(skillsRoot, skillName, subPath = 'SKILL.md') {
  if (!skillName || !/^[a-z0-9-]+$/.test(skillName)) {
    throw new Error(`Invalid skill identifier: ${skillName}`);
  }
  const rootResolved = path.resolve(skillsRoot);
  const target = path.resolve(rootResolved, skillName, subPath);
  if (!target.startsWith(rootResolved + path.sep)) {
    throw new Error('Path traversal detected in skill path');
  }
  return target;
}
