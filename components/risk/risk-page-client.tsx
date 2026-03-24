'use client';

import { useState } from 'react';
import { KpiTracker } from '@/components/risk/kpi-tracker';
import { RiskMatrix, type RiskCellSelection } from '@/components/risk/risk-matrix';
import { RiskTable } from '@/components/risk/risk-table';

export function RiskPageClient() {
  const [selectedCell, setSelectedCell] = useState<RiskCellSelection | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Risk & Compliance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Portfolio-level risk posture and progress against PIC performance targets.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <RiskMatrix selectedCell={selectedCell} onSelectCell={setSelectedCell} />
        <KpiTracker />
      </div>

      <RiskTable selectedCell={selectedCell} />
    </div>
  );
}
