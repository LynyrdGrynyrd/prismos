'use client';

import type { ProjectFinancials } from '@/modules/financials/model';
import type { CashFlow } from './cash-flow-grid';
import { CashFlowTable } from './CashFlowTable';
import { CostTable } from './CostTable';
import type { EstimatedProject } from './GroupEstimateDialog';
import { ProbabilityInputs } from './ProbabilityInputs';

export interface FinancialsFormProps {
  project: EstimatedProject;
  /** The gate the costs still ahead count from: the one whose ECV formula applies (`ecvGate`), or 6 once launched. */
  gate: number;
  onUpdate: (patch: Partial<ProjectFinancials>) => void;
  /** `onUpdate`, resolving to whether the project holds the edit once it is saved. */
  onUpdateStored: (patch: Partial<ProjectFinancials>) => Promise<boolean>;
  onEditCashFlows: (edit: (current: readonly CashFlow[]) => CashFlow[]) => void;
}

/** Everything a person enters about a project's money, in the order they know it: costs, cash flows, chances. */
export function FinancialsForm({ project, gate, onUpdate, onUpdateStored, onEditCashFlows }: FinancialsFormProps) {
  const { financials } = project;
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
      <ProbabilityInputs project={project} onUpdate={onUpdate} onUpdateStored={onUpdateStored} />
    </div>
  );
}
