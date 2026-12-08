const SKILL_SYNONYMS = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  ecmascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  node: 'Node.js',
  nodejs: 'Node.js',
  'node.js': 'Node.js',
  express: 'Express.js',
  expressjs: 'Express.js',
  'express.js': 'Express.js',
  react: 'React',
  reactjs: 'React',
  'react.js': 'React',
  next: 'Next.js',
  nextjs: 'Next.js',
  'next.js': 'Next.js',
  postgres: 'PostgreSQL',
  postgresql: 'PostgreSQL',
  mongo: 'MongoDB',
  mongodb: 'MongoDB',
  mysql: 'MySQL',
  springboot: 'Spring Boot',
  'spring boot': 'Spring Boot',
  spring: 'Spring',
  java: 'Java',
  python: 'Python',
  py: 'Python',
  docker: 'Docker',
  k8s: 'Kubernetes',
  kubernetes: 'Kubernetes',
  aws: 'AWS',
  'amazon web services': 'AWS',
  gcp: 'GCP',
  'google cloud': 'GCP',
  rest: 'REST API',
  restful: 'REST API',
  'restful api': 'REST API',
  'restful apis': 'REST API',
  'rest api': 'REST API',
  'rest apis': 'REST API',
  git: 'Git',
  github: 'GitHub',
  'ci/cd': 'CI/CD',
  cicd: 'CI/CD',
  tailwind: 'Tailwind CSS',
  tailwindcss: 'Tailwind CSS',
  'tailwind css': 'Tailwind CSS',
  linux: 'Linux',
  sql: 'SQL',
  html: 'HTML',
  html5: 'HTML',
  css: 'CSS',
  css3: 'CSS',
  graphql: 'GraphQL',
  redis: 'Redis',
  terraform: 'Terraform',
  jenkins: 'Jenkins',
  angular: 'Angular',
  angularjs: 'Angular',
  vue: 'Vue.js',
  vuejs: 'Vue.js',
};

export function normalizeSkill(rawSkill) {
  if (!rawSkill || typeof rawSkill !== 'string') return '';
  const cleaned = rawSkill.trim().replace(/\s+/g, ' ');
  const key = cleaned.toLowerCase();
  return SKILL_SYNONYMS[key] || cleaned;
}

export function normalizeSkillList(skills = []) {
  const seen = new Map();
  for (const s of skills) {
    const norm = normalizeSkill(s);
    if (!norm) continue;
    const key = norm.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, norm);
    }
  }
  return Array.from(seen.values());
}

export function slugify(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
