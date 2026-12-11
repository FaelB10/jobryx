import { computeMatchScore, normalizeSkill } from '../src/utils/matching';

describe('normalizeSkill', () => {
  it('lowercases and trims', () => {
    expect(normalizeSkill('  React  ')).toBe('react');
  });

  it('resolves common aliases', () => {
    expect(normalizeSkill('reactjs')).toBe('react');
    expect(normalizeSkill('Node.js')).toBe('node');
    expect(normalizeSkill('TS')).toBe('typescript');
    expect(normalizeSkill('postgres')).toBe('postgresql');
  });

  it('returns the value unchanged when no alias', () => {
    expect(normalizeSkill('Rust')).toBe('rust');
  });
});

describe('computeMatchScore', () => {
  it('returns 0 when offer has no tags', () => {
    expect(computeMatchScore(['react', 'node'], [])).toBe(0);
  });

  it('returns 100 when user has all required skills', () => {
    expect(computeMatchScore(['react', 'typescript'], ['react', 'typescript'])).toBe(100);
  });

  it('returns 50 when user covers half of the requirements', () => {
    expect(computeMatchScore(['react'], ['react', 'node'])).toBe(50);
  });

  it('returns 0 when user has no overlap', () => {
    expect(computeMatchScore(['java'], ['react', 'node'])).toBe(0);
  });

  it('is case-insensitive', () => {
    expect(computeMatchScore(['REACT'], ['react'])).toBe(100);
  });

  it('uses the alias map on both sides', () => {
    expect(computeMatchScore(['reactjs'], ['React.js'])).toBe(100);
  });

  it('rounds to the nearest integer', () => {
    expect(computeMatchScore(['react'], ['react', 'node', 'typescript'])).toBe(33);
  });

  it('does not double-count duplicates on the offer side', () => {
    expect(computeMatchScore(['react', 'node'], ['react', 'react', 'node'])).toBe(100);
  });
});
