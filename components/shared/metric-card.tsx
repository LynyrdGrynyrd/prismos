import { Card, CardContent } from '@/components/ui/card';

export function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
        <p className="mt-3 text-2xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}
