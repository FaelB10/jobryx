import { computeRelevanceScore } from '../src/utils/scoring';

describe('computeRelevanceScore', () => {
  const today = new Date();

  it('gives a fresh, complete offer a high score', () => {
    const score = computeRelevanceScore(today, '50–65k €', ['react', 'node', 'aws']);
    expect(score).toBeGreaterThanOrEqual(100);
    expect(score).toBeLessThanOrEqual(100);
  });

  it('clamps the score to the 0–100 range', () => {
    const veryOld = new Date('2000-01-01');
    expect(computeRelevanceScore(veryOld, null, [])).toBe(0);
  });

  it('penalises older offers', () => {
    const recent = computeRelevanceScore(today, null, []);
    const old = new Date(today.getTime() - 10 * 86_400_000);
    const older = computeRelevanceScore(old, null, []);
    expect(older).toBeLessThan(recent);
  });

  it('rewards a provided salary', () => {
    const old = new Date(today.getTime() - 20 * 86_400_000);
    const withSalary = computeRelevanceScore(old, '40k €', []);
    const without = computeRelevanceScore(old, null, []);
    expect(withSalary).toBeGreaterThan(without);
  });

  it('rewards offers with three or more tags', () => {
    const old = new Date(today.getTime() - 20 * 86_400_000);
    const rich = computeRelevanceScore(old, null, ['a', 'b', 'c']);
    const poor = computeRelevanceScore(old, null, ['a']);
    expect(rich).toBeGreaterThan(poor);
  });
});
