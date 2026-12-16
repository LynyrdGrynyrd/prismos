'use client';

import { useCallback } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';

const EDITABLE_FINANCIAL_KEYS = [
  'devCost',
  'commercializationCost',
  'validationCost',
  'feasibilityCost',
  'discountRate',
  'cashFlows',
  'probabilityDevelopmentSuccess',
  'probabilityValidationSuccess',
  'probabilityCommercialSuccess',
  'probabilityFeasibilitySuccess',
  // When the probabilities were entered: the form stamps a save that changes one (handoff block 5).
  'probabilitiesSetAt',
  'resourcesRemaining',
  'resourcesRemainingUnit',
] as const;

type EditableFinancialKey = (typeof EDITABLE_FINANCIAL_KEYS)[number];
type FinancialModelingPatch = Partial<Pick<ProjectFinancials, EditableFinancialKey>>;

/**
 * The Financials tab's edits, sent to the store as they come: it re-derives the project at once,
 * and the project write queue batches the saves and flushes them when the page hides
 * (`prism-project-write.ts`). Only the fields a user edits pass; derived values never do.
 */
export function useFinancialModelingSession(projectId: string) {
  const { project, updateFinancials } = useStore(
    useShallow((state) => ({
      project: state.prismProjects.find((candidate) => candidate.id === projectId),
      updateFinancials: state.updateFinancials,
    })),
  );

  const handleUpdate = useCallback(
    (patch: Partial<ProjectFinancials>) => {
      const editable = pickFinancialModelingPatch(patch);
      if (Object.keys(editable).length > 0) updateFinancials(projectId, editable);
    },
    [projectId, updateFinancials],
  );

  const cashFlows = project?.financials.cashFlows;
  const handleAddCashFlow = useCallback(
    (cashFlow: { year: number; amount: number }) => {
      if (cashFlows) updateFinancials(projectId, { cashFlows: [...cashFlows, cashFlow] });
    },
    [cashFlows, projectId, updateFinancials],
  );

  const handleRemoveCashFlow = useCallback(
    (index: number) => {
      if (cashFlows) updateFinancials(projectId, { cashFlows: cashFlows.filter((_, candidate) => candidate !== index) });
    },
    [cashFlows, projectId, updateFinancials],
  );

  return {
    financials: project?.financials ?? null,
    handleAddCashFlow,
    handleRemoveCashFlow,
    handleUpdate,
    project,
  };
}

function pickFinancialModelingPatch(patch: Partial<ProjectFinancials>): FinancialModelingPatch {
  return Object.fromEntries(
    EDITABLE_FINANCIAL_KEYS.flatMap((key) => {
      const value = patch[key];
      return value === undefined ? [] : [[key, value]];
    }),
  ) as FinancialModelingPatch;
}
