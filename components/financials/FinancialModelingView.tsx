'use client';

import { ArrowLeft } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FinancialsForm } from './FinancialsForm';
import { CashFlowTable } from './CashFlowTable';
import { EcvDashboard } from './EcvDashboard';
import { EcvFormulaReference } from './EcvFormulaReference';
import { SectionErrorBoundary } from '@/components/shared/error-boundary';
import { useFinancialModelingSession } from './use-financial-modeling-session';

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

const MonteCarloTab = dynamic(
  () => import('./MonteCarloTab').then((mod) => mod.MonteCarloTab),
  {
    loading: () => (
      <FinancialTabSkeleton
        title="Loading Monte Carlo"
        description="Preparing the simulation workspace."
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
 * Wires FinancialsForm and CashFlowTable through a local financial modeling session,
 * then flushes consolidated edits into prism-financial-slice.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function FinancialModelingView({ projectId }: FinancialModelingViewProps) {
  const { financials, handleAddCashFlow, handleRemoveCashFlow, handleUpdate, project } =
    useFinancialModelingSession(projectId);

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

  const { gateNumber, name } = project;
  if (!financials) return null;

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
