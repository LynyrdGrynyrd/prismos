'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Project } from '@/types/project';

function severityVariant(score: number) {
  if (score >= 16) return 'destructive' as const;
  if (score >= 10) return 'default' as const;
  if (score >= 5) return 'secondary' as const;
  return 'outline' as const;
}

export function RisksTab({ project }: { project: Project }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Project Risks</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {project.risks.length > 0 ? project.risks.map((risk) => (
          <div key={risk.id} className="rounded-lg border bg-muted/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{risk.description}</p>
              <div className="flex items-center gap-2">
                <Badge variant={severityVariant(risk.score)}>{risk.score}</Badge>
                <Badge variant="outline">{risk.status}</Badge>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span>Likelihood {risk.likelihood}</span>
              <span>Impact {risk.impact}</span>
              <span>Owner {risk.owner}</span>
              {risk.category ? <span>Category {risk.category}</span> : null}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{risk.mitigation}</p>
          </div>
        )) : <p className="text-sm text-muted-foreground">No project-level risks recorded yet.</p>}
      </CardContent>
    </Card>
  );
}
