'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { MetricCard } from '@/components/shared/metric-card';
import { formatCurrencyShort } from '@/lib/format-utils';

export function PartnerValueSummary({
  projectCount,
  fundingLeveraged,
  placementCount,
  impactCount,
  membershipStatus,
}: {
  projectCount: number;
  fundingLeveraged: number;
  placementCount: number;
  impactCount: number;
  membershipStatus?: string;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
      <MetricCard label="Projects Supported" value={projectCount.toLocaleString()} />
      <MetricCard label="Funding Leveraged" value={formatCurrencyShort(fundingLeveraged)} />
      <MetricCard label="Placements" value={placementCount.toLocaleString()} />
      <MetricCard label="Impact Entries" value={impactCount.toLocaleString()} />
      <Card className="border-border/60 shadow-sm">
        <CardContent className="p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Membership</p>
          <div className="mt-3">
            {membershipStatus ? <Badge variant="outline">{membershipStatus.replace(/-/g, ' ')}</Badge> : <span className="text-sm text-muted-foreground">Not recorded</span>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

