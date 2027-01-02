'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { FinancialsForm } from './FinancialsForm';
import { CfoMetricsCard } from './CfoMetricsCard';
import { EcvDashboard, NoEcv } from './EcvDashboard';
import { EcvFormulaReference } from './EcvFormulaReference';
import { EcvOutcomes } from './EcvOutcomes';
import { EcvSensitivity } from './EcvSensitivity';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { useFinancialModelingSession } from './use-financial-modeling-session';
import { ProjectHeader } from '@/modules/projects/ui/ProjectHeader';
import { ProjectNotFound } from '@/modules/projects/ui/ProjectNotFound';
import { AI_ADOPTION_NO_ECV, ecvGate, isProductProject } from '@/modules/projects/model';
// Static: its chunk is 4 KiB, and a dynamic import kept a skeleton up for ~300 ms.
import { MonteCarloTab } from './MonteCarloTab';
import { allows } from '@/platform/auth/permissions';
import { useStore } from '@/composition/store';

function FinancialTabSkeleton({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{description}</p>
        <div className="h-24 animate-pulse rounded-md bg-muted/50" />
      </CardContent>
    </Card>
  );
}

const FuzzyPayoffTab = dynamic(
  () => import('./FuzzyPayoffTab').then((mod) => mod.FuzzyPayoffTab),
  {
    loading: () => (
      <FinancialTabSkeleton
        title="Loading fuzzy pay-off"
        description="Preparing the payoff scenario workspace."
      />
    ),
  },
);

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface FinancialModelingViewProps {
  projectId: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * A project's Financials page: what it is worth first, then the inputs beside what can happen and
 * what the answer rests on, with the fuzzy pay-off and Monte Carlo in tabs of their own.
 *
 * Edits go through useFinancialModelingSession, which sends each one to the project write queue.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export function FinancialModelingView({ projectId }: FinancialModelingViewProps) {
  const { financials, handleEditCashFlows, handleUpdate, handleUpdateStored, project } = useFinancialModelingSession(projectId);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));

  if (!project) return <ProjectNotFound />;
  if (!financials) return null;

  const gate = ecvGate(project);
  // Past the last gate every stage's money is spent: a launched product has nothing ahead.
  const costGate = project.stage === 'post-launch' ? 6 : gate;

  return (
    <div className="flex flex-col gap-6">
      <ProjectHeader project={project} current="financials" />

      <EcvDashboard project={project} />

      {!!financials.importEvidence?.length && (
        <Link href={`/migration#${encodeURIComponent('sources-' + project.id)}`} className="self-start text-sm text-primary underline underline-offset-4 print:hidden">
          Review imported sources
        </Link>
      )}

      <Tabs defaultValue="ecv">
        {/* On a phone the tabs scroll sideways; each tab is focusable, so the keyboard reaches them all. */}
        <TabsList aria-label="Financial model" className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="ecv">ECV Analysis</TabsTrigger>
          <TabsTrigger value="fuzzy">Fuzzy Pay-Off</TabsTrigger>
          <TabsTrigger value="montecarlo">Monte Carlo</TabsTrigger>
        </TabsList>

        <TabsContent value="ecv" className="mt-6">
          {/* On paper a block: Chromium lays a grid row that runs over a page break over the next one. */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] print:block print:space-y-6">
            {/* Read-only to a role the API refuses project changes from. */}
            <fieldset disabled={!canEdit} className="min-w-0">
              <FinancialsForm project={project} gate={costGate} onUpdate={handleUpdate} onUpdateStored={handleUpdateStored} onEditCashFlows={handleEditCashFlows} />
            </fieldset>
            {isProductProject(project) && (
              <div className="flex min-w-0 flex-col gap-6">
                <EcvOutcomes financials={financials} gate={gate} />
                <EcvSensitivity project={project} />
                <CfoMetricsCard financials={financials} />
                <EcvFormulaReference gateNumber={gate} financials={financials} />
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="fuzzy" className="mt-6">
          <SectionErrorBoundary fallbackLabel="Fuzzy Pay-Off">
            {isProductProject(project) ? <FuzzyPayoffTab projectId={projectId} /> : <NoEcv reason={AI_ADOPTION_NO_ECV} />}
          </SectionErrorBoundary>
        </TabsContent>

        <TabsContent value="montecarlo" className="mt-6">
          <SectionErrorBoundary fallbackLabel="Monte Carlo Simulation">
            <MonteCarloTab projectId={projectId} />
          </SectionErrorBoundary>
        </TabsContent>
      </Tabs>
    </div>
  );
}
