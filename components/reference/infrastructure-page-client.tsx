'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/format-utils';
import { useLegacyInfrastructureFacility } from '@/store/legacy-hooks';

export function InfrastructurePageClient() {
  const facility = useLegacyInfrastructureFacility();

  if (!facility) {
    return <div>No infrastructure data available.</div>;
  }

  const specs = facility.specs ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Infrastructure</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pilot facility build-out, operating milestones, and core technical specifications.
        </p>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>{facility.projectName}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Info title="Location" value={facility.location} />
            <Info title="Funding" value={formatCurrency(facility.fundingAmount)} />
            <Info title="Construction Start" value={facility.constructionStart ?? 'TBD'} />
            <Info title="Operations Start" value={facility.operationsStart ?? 'TBD'} />
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Object.entries(specs).map(([key, value]) => (
              <Info key={key} title={key} value={Array.isArray(value) ? value.join(', ') : String(value)} />
            ))}
          </div>

          <Info title="Manager" value={facility.manager ?? 'Unassigned'} />
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{title}</p>
      <p className="mt-2 text-sm font-medium">{value}</p>
    </div>
  );
}
