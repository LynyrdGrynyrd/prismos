'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrencyShort } from '@/lib/format-utils';
import type { Project } from '@/types/project';

export function PartnerProjects({ projects }: { projects: Project[] }) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle>Projects</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {projects.length > 0 ? projects.map((project) => (
          <div key={project.id} className="rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">{project.name}</p>
                <p className="text-sm text-muted-foreground">{project.partnerName}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{project.status}</Badge>
                <Badge variant="secondary">{project.stageId.replace(/-/g, ' ')}</Badge>
              </div>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <Detail label="Funding" value={typeof project.fundingAmount === 'number' ? formatCurrencyShort(project.fundingAmount) : 'Not set'} />
              <Detail label="Lead" value={project.projectLead ?? 'Unassigned'} />
            </div>
          </div>
        )) : <p className="text-sm text-muted-foreground">No associated projects found.</p>}
      </CardContent>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
