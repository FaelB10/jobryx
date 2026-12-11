/**
 * Relevance score for an offer — the data feature behind the dashboard ranking.
 *
 * score = 100
 *       - (days since publication × 2)   // freshness
 *       + 10 if a salary is provided     // completeness
 *       + 5  if the offer has ≥ 3 tags   // richness
 *
 * Clamped to the 0–100 range.
 */
const DAY_MS = 86_400_000;

export function computeRelevanceScore(
  postedAt: Date,
  salary: string | null,
  tags: string[],
): number {
  const days = Math.max(0, (Date.now() - postedAt.getTime()) / DAY_MS);

  let score = 100;
  score -= Math.round(days * 2);
  if (salary) score += 10;
  if (tags.length >= 3) score += 5;

  return Math.max(0, Math.min(100, score));
}
