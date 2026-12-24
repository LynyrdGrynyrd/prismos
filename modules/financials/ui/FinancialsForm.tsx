'use client';

import type { ProjectFinancials } from '@/modules/financials/model';
import type { CashFlow } from './cash-flow-grid';
import { CashFlowTable } from './CashFlowTable';
import { CostTable } from './CostTable';
import { ProbabilityInputs } from './ProbabilityInputs';

export interface FinancialsFormProps {
  financials: ProjectFinancials;
  /** The gate the costs still ahead count from: the one whose ECV formula applies (`ecvGate`), or 6 once launched. */
  gate: number;
  onUpdate: (patch: Partial<ProjectFinancials>) => void;
  onEditCashFlows: (edit: (current: readonly CashFlow[]) => CashFlow[]) => void;
}

/** Everything a person enters about a project's money, in the order they know it: costs, cash flows, chances. */
export function FinancialsForm({ financials, gate, onUpdate, onEditCashFlows }: FinancialsFormProps) {
  return (
    <div className="flex flex-col gap-6">
      <CostTable financials={financials} gate={gate} onUpdate={onUpdate} />
      <CashFlowTable
        cashFlows={financials.cashFlows}
        discountRate={financials.discountRate}
        pv={financials.pv}
        onEditCashFlows={onEditCashFlows}
        onDiscountRate={(discountRate) => onUpdate({ discountRate })}
      />
      <ProbabilityInputs financials={financials} onUpdate={onUpdate} />
    </div>
  );
}
