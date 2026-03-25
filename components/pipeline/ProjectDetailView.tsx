'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calculator,
  ClipboardList,
  Info,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import type { StatusTone } from '@/components/shared/StatusBadge';
import { useStore } from '@/store';
import { labelize, formatCurrencyShort } from '@/lib/format-utils';
import type { PrismProjectStatus } from '@/types/prism-project';

const STATUS_TONE_MAP: Record<PrismProjectStatus, StatusTone> = {
  active: 'success',
  'on-hold': 'neutral',
  killed: 'danger',
  completed: 'success',
  'red-flag': 'warning',
};

export function ProjectDetailView({ projectId }: { projectId: string }) {
  const router = useRouter();
  const project = useStore((state) =>
    state.prismProjects.find((p) => p.id === projectId),
  );

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Info className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-semibold">Project Not Found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The project you are looking for does not exist or has been removed.
        </p>
        <Button variant="outline" className="mt-4" onClick={() => router.push('/app/projects')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Pipeline
        </Button>
      </div>
    );
  }

  const latestEval =
    project.prismEvaluations.length > 0
      ? project.prismEvaluations[project.prismEvaluations.length - 1]
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="mb-2 -ml-2"
            onClick={() => router.push('/app/projects')}
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            Pipeline
          </Button>
          <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {project.description}
          </p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Stage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary">{labelize(project.stage)}</Badge>
            <p className="mt-1 text-xs text-muted-foreground">
              Gate {project.gateNumber} &middot; {labelize(project.processVariant)} process
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <StatusBadge tone={STATUS_TONE_MAP[project.status]}>
              {labelize(project.status)}
            </StatusBadge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Innovation Type
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="outline">{labelize(project.innovationType)}</Badge>
            <p className="mt-1 text-xs text-muted-foreground">
              {labelize(project.trackType)} track
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Technology Readiness
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">TRL {project.trl}</p>
          </CardContent>
        </Card>
      </div>

      {/* PRISM & Financial summary */}
      {latestEval && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                PRISM Score
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {latestEval.calculations.totalScore.toFixed(1)}
              </p>
              <p className="text-xs text-muted-foreground">out of 100</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Ps (Probability of Success)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {latestEval.calculations.ps.toFixed(0)}%
              </p>
              <p className="text-xs text-muted-foreground italic">
                Approximation based on published validation data (Cooper, 2025)
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                ECV
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p
                className={`inline-flex items-center gap-1 text-2xl font-bold ${project.financials.ecv >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}
              >
                {project.financials.ecv >= 0 ? (
                  <TrendingUp className="h-5 w-5" aria-label="positive ECV" />
                ) : (
                  <TrendingDown className="h-5 w-5" aria-label="negative ECV" />
                )}
                {formatCurrencyShort(project.financials.ecv)}
              </p>
              <p className="text-xs text-muted-foreground">
                Gate {project.gateNumber} formula
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Team info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Team
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm">
            <span className="font-medium">Sponsor:</span> {project.sponsor}
          </p>
          <p className="text-sm">
            <span className="font-medium">Lead:</span> {project.lead}
          </p>
          {project.teamMembers.length > 0 && (
            <p className="text-sm">
              <span className="font-medium">Team:</span>{' '}
              {project.teamMembers.map((m) => m.name).join(', ')}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Navigation links */}
      <div className="flex flex-wrap gap-3">
        <Link href={`/app/projects/${project.id}/prism`}>
          <Button variant="outline">
            <ClipboardList className="mr-2 h-4 w-4" />
            PRISM Scoring
          </Button>
        </Link>
        <Link href={`/app/projects/${project.id}/financials`}>
          <Button variant="outline">
            <Calculator className="mr-2 h-4 w-4" />
            Financials
          </Button>
        </Link>
      </div>
    </div>
  );
}
