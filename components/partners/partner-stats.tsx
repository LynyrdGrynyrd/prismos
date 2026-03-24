'use client';

import { Card, CardContent } from '@/components/ui/card';
import type { Partner } from '@/types/portfolio';

export function PartnerStats({ partners }: { partners: Partner[] }) {
  const byType = partners.reduce<Record<Partner['type'], number>>(
    (accumulator, partner) => {
      accumulator[partner.type] += 1;
      return accumulator;
    },
    { cornerstone: 0, investing: 0, research: 0, community: 0 },
  );

  const healthCounts = partners.reduce(
    (accumulator, partner) => {
      const status = partner.health?.override?.status ?? partner.health?.computed;
      if (status) {
        accumulator[status] += 1;
      }
      return accumulator;
    },
    { green: 0, yellow: 0, red: 0 },
  );

  const stats = [
    { label: 'Total Partners', value: partners.length.toLocaleString() },
    { label: 'Cornerstone', value: byType.cornerstone.toLocaleString() },
    { label: 'Investing', value: byType.investing.toLocaleString() },
    { label: 'Research', value: byType.research.toLocaleString() },
    { label: 'Community', value: byType.community.toLocaleString() },
    { label: 'Healthy', value: `${healthCounts.green}/${healthCounts.yellow}/${healthCounts.red}` },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
      {stats.map((stat) => (
        <Card key={stat.label} className="border-border/60 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{stat.label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight">{stat.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
