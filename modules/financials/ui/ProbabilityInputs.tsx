'use client';

import { lazy, memo, Suspense, useRef, useState } from 'react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { formatDate, formatPercent, fractionToPercent } from '@/shared/lib/format-utils';
import type { Patch } from '@/shared/lib/patch';
import { PS_PC_PT_LABEL, probabilityPatch, derivedSuccess, estimateSource, type GroupEstimate, type ProjectFinancials } from '@/modules/financials/model';
import { isProductProject } from '@/modules/projects/model';
import type { EstimatedProject } from './GroupEstimateDialog';
import { EstimatePcDialog, EstimatePtDialog } from './ProbabilityEstimators';
import { PercentField } from './saved-field';

const GroupEstimateDialog = lazy(() => import('./GroupEstimateDialog').then((mod) => ({ default: mod.GroupEstimateDialog })));

/** The ECV probabilities, in the order the stages come. */
const PROBABILITIES = [
  { name: 'probabilityFeasibilitySuccess', id: 'pf', label: 'Pf (feasibility success, %)' },
  { name: 'probabilityDevelopmentSuccess', id: 'pd', label: 'Pd (development success, %)' },
  { name: 'probabilityValidationSuccess', id: 'pv', label: 'Pv (validation success, %)' },
  { name: 'probabilityCommercialSuccess', id: 'pc', label: 'Pc (commercial success, not Ps, %)' },
] as const;

/** What a probability rests on, beside its field: how many people, when, their range and the value before. */
function groupEstimateText({ rounds, usedAt, before }: GroupEstimate): string {
  const last = rounds.at(-1)!;
  const [low, high] = [last[0]!, last.at(-1)!].map((estimate) => `${fractionToPercent(estimate)}%`);
  return `Group estimate of ${last.length}, ${formatDate(usedAt)} · ${low === high ? low : `${low} to ${high}`} · was ${fractionToPercent(before)}%`;
}

type Probabilities = Partial<Pick<ProjectFinancials, (typeof PROBABILITIES)[number]['name']>>;

/**
 * The probabilities the ECV weighs its costs and payoff by.
 *
 * CRITICAL: Pc (commercial) is an input, apart from Ps (overall), which is Pc x Pt and read-only.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export const ProbabilityInputs = memo(function ProbabilityInputs({ project, onUpdate, onUpdateStored }: {
  project: EstimatedProject;
  onUpdate: (patch: Patch<ProjectFinancials>) => void;
  onUpdateStored: (patch: Patch<ProjectFinancials>) => Promise<boolean>;
}) {
  const { financials } = project;
  // Cooper's Tables 1 and 2 (2023): each dialog starts afresh, from the project's current Pv.
  const [estimating, setEstimating] = useState<'pc' | 'pt' | 'group' | null>(null);
  const groupButton = useRef<HTMLButtonElement>(null);
  /** Records when an estimate was entered, so a later check can tell one from a new project's default. */
  const enter = (probabilities: Probabilities) => onUpdate(probabilityPatch(financials, probabilities));

  const { pt, ps } = derivedSuccess(
    financials.probabilityCommercialSuccess,
    financials.probabilityDevelopmentSuccess,
    financials.probabilityValidationSuccess,
  );

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Chances of Success" className="mb-0" />
      </CardHeader>
      <CardContent className="@container flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setEstimating('pc')}>
            Estimate Pc
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setEstimating('pt')}>
            Estimate Pt
          </Button>
          {/* Without an ECV, the number would go nowhere. */}
          {isProductProject(project) && (
            <Button ref={groupButton} type="button" variant="outline" size="sm" onClick={() => setEstimating('group')}>
              Group estimate
            </Button>
          )}
        </div>
        <div className="grid gap-4 @sm:grid-cols-2">
          {PROBABILITIES.map(({ name, id, label }) => {
            const source = estimateSource(financials, id);
            const pending = financials[name] === 0.5 && financials.probabilityEntries?.[name] !== 0.5;
            return (
              <div key={name} className="flex flex-col gap-1.5">
                <Label htmlFor={id}>{label}</Label>
                <div>
                  <PercentField id={id} value={financials[name]} isDefault={pending} onSave={(probability) => enter({ [name]: probability })} className="tabular-nums" />
                </div>
                {pending && (
                  <Button type="button" className="self-start" size="sm" variant="outline" onClick={() => enter({ [name]: 0.5 })}>
                    Confirm {label.slice(0, 2)} at 50%
                  </Button>
                )}
                {source && <p className="text-xs text-muted-foreground">{groupEstimateText(source)}</p>}
              </div>
            );
          })}
        </div>
        <dl className="grid gap-3 rounded-lg border bg-muted/50 p-4 @sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Pt = Pd x Pv (technical success)</dt>
            <dd className="mt-1 text-sm font-medium tabular-nums" data-testid="pt-display">{formatPercent(pt * 100)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{PS_PC_PT_LABEL}</dt>
            <dd className="mt-1 text-sm font-medium tabular-nums" data-testid="ps-derived-display">{formatPercent(ps * 100)}</dd>
          </div>
        </dl>
        {estimating === 'pc' && (
          <EstimatePcDialog
            open
            onOpenChange={(open) => setEstimating(open ? 'pc' : null)}
            onUse={(pc) => enter({ probabilityCommercialSuccess: pc })}
          />
        )}
        {estimating === 'pt' && (
          <EstimatePtDialog
            open
            onOpenChange={(open) => setEstimating(open ? 'pt' : null)}
            pv={financials.probabilityValidationSuccess}
            onUse={({ pd, pv }) => enter({ probabilityDevelopmentSuccess: pd, probabilityValidationSuccess: pv })}
          />
        )}
        {estimating === 'group' && (
          <Suspense fallback={null}>
            <GroupEstimateDialog
              project={project}
              onUse={onUpdateStored}
              onClose={() => setEstimating(null)}
              returnFocus={() => groupButton.current?.focus()}
            />
          </Suspense>
        )}
      </CardContent>
    </Card>
  );
});
