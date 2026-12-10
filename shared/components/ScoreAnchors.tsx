/** What the low and the high end of a 1-10 score row mean, under the row. */
export function ScoreAnchors({ low, high }: { low: string; high: string }) {
  return (
    <div className="flex justify-between gap-4 text-xs text-muted-foreground">
      <span>{low}</span>
      <span className="text-right">{high}</span>
    </div>
  );
}
