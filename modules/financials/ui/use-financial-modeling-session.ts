'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { calculateAllFinancials } from '@/modules/financials/model/financial-calculator';
import { useStore } from '@/composition/store';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';

const FINANCIAL_FLUSH_DEBOUNCE_MS = 400;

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
  'resourcesRemaining',
  'resourcesRemainingUnit',
] as const;

type EditableFinancialKey = (typeof EDITABLE_FINANCIAL_KEYS)[number];
type FinancialModelingPatch = Partial<Pick<ProjectFinancials, EditableFinancialKey>>;

export function useFinancialModelingSession(projectId: string) {
  const { project, updateFinancials } = useStore(
    useShallow((state) => ({
      project: state.prismProjects.find((candidate) => candidate.id === projectId),
      updateFinancials: state.updateFinancials,
    })),
  );

  const [pendingPatch, setPendingPatch] = useState<FinancialModelingPatch>({});
  const pendingPatchRef = useRef<FinancialModelingPatch>(pendingPatch);

  useEffect(() => {
    pendingPatchRef.current = pendingPatch;
  }, [pendingPatch]);

  const financials = useMemo(() => {
    if (!project) return null;
    if (Object.keys(pendingPatch).length === 0) {
      return project.financials;
    }

    return calculateAllFinancials(
      { ...project.financials, ...pendingPatch },
      project.gateNumber,
    );
  }, [pendingPatch, project]);

  const flushPendingPatch = useCallback((persistImmediately = false) => {
    const patch = pendingPatchRef.current;
    if (Object.keys(patch).length === 0) return;

    pendingPatchRef.current = {};
    setPendingPatch((current) => pruneCommittedPatch(current, patch));
    updateFinancials(projectId, patch);

    if (persistImmediately) {
      flushQueuedPrismProjectWrites();
    }
  }, [projectId, updateFinancials]);

  const mergePendingPatch = useCallback((patch: Partial<ProjectFinancials>) => {
    const nextPatch = pickFinancialModelingPatch(patch);
    if (Object.keys(nextPatch).length === 0) return;

    setPendingPatch((current) => ({
      ...current,
      ...nextPatch,
    }));
  }, []);

  const handleUpdate = useCallback((patch: Partial<ProjectFinancials>) => {
    mergePendingPatch(patch);
  }, [mergePendingPatch]);

  const handleAddCashFlow = useCallback((cashFlow: { year: number; amount: number }) => {
    if (!financials) return;

    mergePendingPatch({
      cashFlows: [...financials.cashFlows, cashFlow],
    });
  }, [financials, mergePendingPatch]);

  const handleRemoveCashFlow = useCallback((year: number) => {
    if (!financials) return;

    mergePendingPatch({
      cashFlows: financials.cashFlows.filter((cashFlow) => cashFlow.year !== year),
    });
  }, [financials, mergePendingPatch]);

  useEffect(() => {
    if (Object.keys(pendingPatch).length === 0) return;

    const timeoutId = window.setTimeout(() => {
      flushPendingPatch();
    }, FINANCIAL_FLUSH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [flushPendingPatch, pendingPatch]);

  useEffect(() => {
    return () => {
      flushPendingPatch(true);
    };
  }, [flushPendingPatch]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePageHide = () => {
      flushPendingPatch(true);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingPatch(true);
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [flushPendingPatch]);

  return {
    financials,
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

function pruneCommittedPatch(
  current: FinancialModelingPatch,
  committed: FinancialModelingPatch,
): FinancialModelingPatch {
  const next = { ...current };

  for (const [key, value] of Object.entries(committed) as [EditableFinancialKey, FinancialModelingPatch[EditableFinancialKey]][]) {
    if (arePatchValuesEqual(next[key], value)) {
      delete next[key];
    }
  }

  return next;
}

function arePatchValuesEqual(
  left: FinancialModelingPatch[EditableFinancialKey],
  right: FinancialModelingPatch[EditableFinancialKey],
): boolean {
  if (Array.isArray(left) || Array.isArray(right)) {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  return left === right;
}
