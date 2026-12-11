const ALIASES: Record<string, string> = {
  reactjs:        'react',
  'react.js':     'react',
  nodejs:         'node',
  'node.js':      'node',
  ts:             'typescript',
  js:             'javascript',
  postgres:       'postgresql',
  pg:             'postgresql',
  'next.js':      'nextjs',
  'vue.js':       'vue',
  vuejs:          'vue',
  py:             'python',
  golang:         'go',
  cpp:            'c++',
  csharp:         'c#',
  k8s:            'kubernetes',
  gcp:            'google cloud',
  aws:            'amazon web services',
  ci:             'continuous integration',
  cicd:           'continuous integration',
};

export function normalizeSkill(skill: string): string {
  const s = skill.trim().toLowerCase();
  return ALIASES[s] ?? s;
}

export function computeMatchScore(userSkills: string[], offerTags: string[]): number {
  const offer = new Set(offerTags.map(normalizeSkill));
  if (offer.size === 0) return 0;
  const user = new Set(userSkills.map(normalizeSkill));
  let hits = 0;
  for (const tag of offer) if (user.has(tag)) hits++;
  return Math.round((hits / offer.size) * 100);
}
