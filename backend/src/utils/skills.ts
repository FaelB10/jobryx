/**
 * Deterministic technical-skills extraction from CV text.
 *
 * No trained model, no external API: the CV text is scanned for occurrences of
 * a curated dictionary of technologies. Each skill has a canonical form (the
 * value stored on the résumé) and a list of aliases. Matching is done on
 * Unicode word boundaries, so punctuation-bearing names (c++, node.js) and
 * multi-word names (machine learning) are handled, and short names never match
 * inside larger words (java != javascript).
 */

// Canonical skill name -> aliases. Canonical forms are lowercase to stay
// aligned with the vocabulary of Offer.tags (see computeMatchScore).
const SKILL_ALIASES: Record<string, string[]> = {
  // Languages
  javascript: ['js'],
  typescript: ['ts'],
  python: [],
  java: [],
  'c++': ['cpp', 'c plus plus'],
  'c#': ['csharp', 'c sharp'],
  c: [],
  go: ['golang'],
  rust: [],
  ruby: [],
  php: [],
  swift: [],
  kotlin: [],
  scala: [],
  'objective-c': ['objective c'],
  perl: [],
  r: [],
  dart: [],
  elixir: [],
  bash: ['shell scripting'],
  sql: [],
  html: ['html5'],
  css: ['css3'],
  sass: ['scss'],

  // Frontend
  react: ['react.js', 'reactjs'],
  'next.js': ['nextjs', 'next js'],
  vue: ['vue.js', 'vuejs'],
  nuxt: ['nuxt.js', 'nuxtjs'],
  angular: ['angular.js', 'angularjs'],
  svelte: [],
  redux: [],
  tailwind: ['tailwindcss', 'tailwind css'],
  bootstrap: [],
  jquery: [],
  webpack: [],
  vite: [],

  // Backend
  node: ['node.js', 'nodejs', 'node js'],
  express: ['express.js', 'expressjs'],
  'nest.js': ['nestjs', 'nest js'],
  django: [],
  flask: [],
  fastapi: ['fast api'],
  spring: ['spring boot', 'springboot'],
  laravel: [],
  symfony: [],
  rails: ['ruby on rails', 'ror'],
  '.net': ['dotnet', 'asp.net'],
  graphql: ['graph ql'],
  'rest api': ['restful', 'rest apis'],
  grpc: [],

  // Databases
  postgresql: ['postgres', 'psql'],
  mysql: [],
  mongodb: ['mongo'],
  redis: [],
  sqlite: [],
  'sql server': ['mssql'],
  oracle: [],
  elasticsearch: ['elastic search'],
  cassandra: [],
  dynamodb: ['dynamo db'],
  prisma: [],
  mariadb: [],

  // Cloud / DevOps
  aws: ['amazon web services'],
  azure: ['microsoft azure'],
  gcp: ['google cloud', 'google cloud platform'],
  docker: [],
  kubernetes: ['k8s'],
  terraform: [],
  ansible: [],
  jenkins: [],
  'github actions': [],
  'gitlab ci': ['gitlab ci/cd'],
  'ci/cd': ['cicd'],
  nginx: [],
  linux: [],
  git: [],

  // Data / ML
  'machine learning': ['ml'],
  'deep learning': [],
  tensorflow: ['tensor flow'],
  pytorch: ['py torch'],
  'scikit-learn': ['scikit learn', 'sklearn'],
  pandas: [],
  numpy: [],
  spark: ['apache spark'],
  hadoop: [],
  kafka: ['apache kafka'],
  airflow: ['apache airflow'],

  // Mobile
  'react native': [],
  flutter: [],
  android: [],
  ios: [],

  // Testing / Tools
  jest: [],
  cypress: [],
  playwright: [],
  selenium: [],
  pytest: [],
  junit: [],
  vitest: [],
  jira: [],
  figma: [],
  agile: [],
  scrum: [],
};

const MAX_SKILLS = 50;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Pre-compiled { canonical, regex } pairs — one per canonical form and alias. */
const SKILL_PATTERNS: ReadonlyArray<{ canonical: string; regex: RegExp }> =
  Object.entries(SKILL_ALIASES).flatMap(([canonical, aliases]) =>
    [canonical, ...aliases].map(term => ({
      canonical,
      regex: new RegExp(
        `(?<![\\p{L}\\p{N}+#.\\-])${escapeRegExp(term)}(?![\\p{L}\\p{N}+#\\-])`,
        'u',
      ),
    })),
  );

/**
 * Extracts the technical skills mentioned in a CV.
 * Returns canonical skill names, deduplicated and sorted alphabetically,
 * capped at 50.
 */
export function extractSkillsFromText(text: string): string[] {
  if (typeof text !== 'string' || text.trim() === '') return [];

  const haystack = text.toLowerCase().replace(/\s+/g, ' ');

  const found = new Set<string>();
  for (const { canonical, regex } of SKILL_PATTERNS) {
    if (found.has(canonical)) continue;
    if (regex.test(haystack)) found.add(canonical);
  }

  return [...found].sort().slice(0, MAX_SKILLS);
}
