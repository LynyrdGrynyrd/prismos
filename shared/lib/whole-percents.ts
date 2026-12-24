/**
 * Each part's share of their total as a whole percent, the shares adding to exactly 100: every share
 * is cut down, and the points left over go to the parts that lost most (largest remainder), the first
 * of two equal losses. All 0 when the parts add to 0.
 */
export function wholePercents(parts: readonly number[]): number[] {
  const total = parts.reduce((sum, part) => sum + part, 0);
  if (total <= 0) return parts.map(() => 0);
  const exact = parts.map((part) => (part / total) * 100);
  const percents = exact.map(Math.floor);
  const left = 100 - percents.reduce((sum, percent) => sum + percent, 0);
  const lost = exact.map((share, i) => ({ i, loss: share - percents[i]! })).toSorted((a, b) => b.loss - a.loss);
  for (const { i } of lost.slice(0, left)) percents[i]! += 1;
  return percents;
}
