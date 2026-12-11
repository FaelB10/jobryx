import { extractSkillsFromText } from '../src/utils/skills';

describe('extractSkillsFromText', () => {
  it('detects canonical skill names', () => {
    expect(extractSkillsFromText('Experienced with React and Docker.')).toEqual([
      'docker',
      'react',
    ]);
  });

  it('resolves aliases to the canonical form', () => {
    expect(extractSkillsFromText('Built APIs with Node.js and Postgres.')).toEqual([
      'node',
      'postgresql',
    ]);
  });

  it('is case-insensitive', () => {
    expect(extractSkillsFromText('PYTHON, TypeScript, kUbErNeTeS')).toEqual([
      'kubernetes',
      'python',
      'typescript',
    ]);
  });

  it('detects multi-word skills', () => {
    expect(
      extractSkillsFromText('Focus on machine learning and github actions pipelines.'),
    ).toEqual(['github actions', 'machine learning']);
  });

  it('flags both the specific and the general skill when they overlap', () => {
    expect(extractSkillsFromText('We build apps with React Native.')).toEqual([
      'react',
      'react native',
    ]);
  });

  it('detects skills containing punctuation', () => {
    expect(extractSkillsFromText('Strong in C++, C# and Node.js')).toEqual([
      'c#',
      'c++',
      'node',
    ]);
  });

  it('deduplicates when a canonical form and its aliases both appear', () => {
    expect(extractSkillsFromText('node and node.js and nodejs')).toEqual(['node']);
  });

  it('does not match a skill inside a larger word', () => {
    expect(extractSkillsFromText('I love javascript')).toEqual(['javascript']);
    expect(extractSkillsFromText('a very good day')).toEqual([]);
  });

  it('returns an empty array for empty or whitespace input', () => {
    expect(extractSkillsFromText('')).toEqual([]);
    expect(extractSkillsFromText('   ')).toEqual([]);
  });

  it('returns an empty array for non-string input', () => {
    // @ts-expect-error testing the defensive guard
    expect(extractSkillsFromText(null)).toEqual([]);
  });

  it('returns sorted, deduplicated skills', () => {
    expect(extractSkillsFromText('typescript, react, docker, react, aws')).toEqual([
      'aws',
      'docker',
      'react',
      'typescript',
    ]);
  });

  it('caps the result at 50 skills', () => {
    const fiftyThree = [
      'javascript', 'typescript', 'python', 'java', 'go', 'rust', 'ruby',
      'php', 'swift', 'kotlin', 'scala', 'perl', 'dart', 'elixir', 'bash',
      'sql', 'html', 'css', 'sass', 'react', 'vue', 'angular', 'svelte',
      'redux', 'tailwind', 'bootstrap', 'jquery', 'webpack', 'vite',
      'django', 'flask', 'spring', 'laravel', 'symfony', 'graphql', 'grpc',
      'mysql', 'redis', 'sqlite', 'oracle', 'cassandra', 'prisma', 'mariadb',
      'docker', 'kubernetes', 'terraform', 'ansible', 'jenkins', 'nginx',
      'linux', 'git', 'jest', 'cypress',
    ].join(', ');
    expect(extractSkillsFromText(fiftyThree)).toHaveLength(50);
  });
});
