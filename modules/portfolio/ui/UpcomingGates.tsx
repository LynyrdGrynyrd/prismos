'use client';

import Link from 'next/link';
import { upcomingGates } from '@/modules/portfolio/model/upcoming-gates';
import type { PrismProject } from '@/modules/projects/model';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatDate, todayIso } from '@/shared/lib/format-utils';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';

const DAYS = 30;

/** Dashboard card: the gate reviews planned for the coming weeks, soonest first. */
export function UpcomingGatesCard({ projects }: { projects: PrismProject[] }) {
  const gates = upcomingGates(projects, todayIso(), DAYS);
  const title = `${gates.length === 0 ? 'No' : gates.length} gate ${gates.length === 1 ? 'review' : 'reviews'} in the next ${DAYS} days`;
  return (
    <Card className="border-border/60 shadow-sm break-inside-avoid">
      <CardHeader>
        <SectionHeader title={title} />
      </CardHeader>
      {gates.length > 0 && (
        <CardContent>
          <ul aria-label="Upcoming gate reviews" className="divide-y divide-border">
            {gates.map(({ project, gate, date }) => (
              <li key={project.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                <Link href={`/pipeline/${project.id}`} className="font-medium hover:underline">
                  {project.name}
                </Link>
                <span className="text-sm text-muted-foreground">
                  Gate {gate} · {formatDate(date)}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}
