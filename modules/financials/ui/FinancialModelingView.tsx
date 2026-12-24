'use client';

import dynamic from 'next/dynamic';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { FinancialsForm } from './FinancialsForm';
import { CashFlowTable } from './CashFlowTable';
import { EcvDashboard, NoEcvForAiAdoption } from './EcvDashboard';
import { EcvFormulaReference } from './EcvFormulaReference';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { useFinancialModelingSession } from './use-financial-modeling-session';
import { ProjectHeader } from '@/modules/projects/ui/ProjectHeader';
import { ProjectNotFound } from '@/modules/projects/ui/ProjectNotFound';
import { ecvGate, isProductProject } from '@/modules/projects/model';
// Static: its chunk is 4 KiB, and a dynamic import kept a skeleton up for ~300 ms (U-32).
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
 * Composed financial modeling view — form on left/top, results on right/bottom.
 * Accessible from the project detail route as a dedicated page.
 *
 * Wires FinancialsForm and CashFlowTable to the project through useFinancialModelingSession,
 * which sends each edit to the project write queue.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export function FinancialModelingView({ projectId }: FinancialModelingViewProps) {
  const { financials, handleAddCashFlow, handleRemoveCashFlow, handleUpdate, project } =
    useFinancialModelingSession(projectId);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));

  if (!project) return <ProjectNotFound />;

  const gateNumber = ecvGate(project);
  if (!financials) return null;

  return (
    <div className="space-y-6">
      <ProjectHeader project={project} current="financials" />

      {/* Tabbed layout */}
      <Tabs defaultValue="ecv">
        {/* On a phone the tabs scroll sideways; each tab is focusable, so the keyboard reaches them all. */}
        <TabsList aria-label="Financial model" className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="ecv">ECV Analysis</TabsTrigger>
          <TabsTrigger value="fuzzy">Fuzzy Pay-Off</TabsTrigger>
          <TabsTrigger value="montecarlo">Monte Carlo</TabsTrigger>
        </TabsList>

        {/* ECV Analysis tab */}
        <TabsContent value="ecv" className="mt-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            {/* Read-only to a role the API refuses project changes from (D-02). */}
            <fieldset disabled={!canEdit} className="min-w-0 space-y-6">
              <FinancialsForm
                financials={financials}
                onUpdate={handleUpdate}
              />
              <CashFlowTable
                cashFlows={financials.cashFlows}
                pv={financials.pv}
                onAddCashFlow={handleAddCashFlow}
                onRemoveCashFlow={handleRemoveCashFlow}
              />
            </fieldset>
            <div className="space-y-6">
              {isProductProject(project) ? (
                <>
                  <EcvDashboard
                    financials={financials}
                    gateNumber={gateNumber}
                  />
                  <EcvFormulaReference
                    gateNumber={gateNumber}
                    financials={financials}
                  />
                </>
              ) : (
                <NoEcvForAiAdoption />
              )}
            </div>
          </div>
        </TabsContent>

        {/* Fuzzy Pay-Off tab */}
        <TabsContent value="fuzzy" className="mt-6">
          <SectionErrorBoundary fallbackLabel="Fuzzy Pay-Off">
            {/* Seeded from the ECV, which an AI-adoption project does not have. */}
            {isProductProject(project) ? <FuzzyPayoffTab projectId={projectId} /> : <NoEcvForAiAdoption />}
          </SectionErrorBoundary>
        </TabsContent>

        {/* Monte Carlo tab */}
        <TabsContent value="montecarlo" className="mt-6">
          <SectionErrorBoundary fallbackLabel="Monte Carlo Simulation">
            <MonteCarloTab projectId={projectId} />
          </SectionErrorBoundary>
        </TabsContent>
      </Tabs>
    </div>
  );
}
