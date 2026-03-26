'use client';

import { useCallback } from 'react';
import { useShallow } from 'zustand/shallow';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useStore } from '@/store';
import type { ProjectFinancials } from '@/types/prism-project';
import { FinancialsForm } from './FinancialsForm';
import { CashFlowTable } from './CashFlowTable';
import { EcvDashboard } from './EcvDashboard';
import { EcvFormulaReference } from './EcvFormulaReference';
import { SectionErrorBoundary } from '@/components/shared/error-boundary';
import { FuzzyPayoffTab } from './FuzzyPayoffTab';
import { MonteCarloTab } from './MonteCarloTab';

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
 * Wires FinancialsForm and CashFlowTable inputs to prism-financial-slice actions,
 * and renders EcvDashboard + EcvFormulaReference from computed state.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function FinancialModelingView({ projectId }: FinancialModelingViewProps) {
  const { project, updateFinancials, addProjectCashFlow, removeProjectCashFlow } = useStore(
    useShallow((state) => {
      const p = state.prismProjects.find((proj) => proj.id === projectId);
      return {
        project: p,
        updateFinancials: state.updateFinancials,
        addProjectCashFlow: state.addProjectCashFlow,
        removeProjectCashFlow: state.removeProjectCashFlow,
      };
    }),
  );

  const handleUpdate = useCallback(
    (patch: Partial<ProjectFinancials>) => {
      updateFinancials(projectId, patch);
    },
    [projectId, updateFinancials],
  );

  const handleAddCashFlow = useCallback(
    (cf: { year: number; amount: number }) => {
      addProjectCashFlow(projectId, cf);
    },
    [projectId, addProjectCashFlow],
  );

  const handleRemoveCashFlow = useCallback(
    (year: number) => {
      removeProjectCashFlow(projectId, year);
    },
    [projectId, removeProjectCashFlow],
  );

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <p className="text-lg text-muted-foreground">Project not found.</p>
        <Link href="/pipeline" className="mt-4">
          <Button variant="outline" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Pipeline
          </Button>
        </Link>
      </div>
    );
  }

  const { financials, gateNumber, name } = project;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/pipeline/${projectId}/prism`}>
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to PRISM
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold">{name}</h1>
          <p className="text-sm text-muted-foreground">
            Financial Modeling — Gate {gateNumber}
          </p>
        </div>
      </div>

      {/* Tabbed layout */}
      <Tabs defaultValue="ecv">
        <TabsList>
          <TabsTrigger value="ecv">ECV Analysis</TabsTrigger>
          <TabsTrigger value="fuzzy">Fuzzy Pay-Off</TabsTrigger>
          <TabsTrigger value="montecarlo">Monte Carlo</TabsTrigger>
        </TabsList>

        {/* ECV Analysis tab */}
        <TabsContent value="ecv" className="mt-6">
          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-6">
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
            </div>
            <div className="space-y-6">
              <EcvDashboard
                financials={financials}
                gateNumber={gateNumber}
              />
              <EcvFormulaReference
                gateNumber={gateNumber}
                financials={financials}
              />
            </div>
          </div>
        </TabsContent>

        {/* Fuzzy Pay-Off tab */}
        <TabsContent value="fuzzy" className="mt-6">
          <SectionErrorBoundary fallbackLabel="Fuzzy Pay-Off">
            <FuzzyPayoffTab projectId={projectId} />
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
