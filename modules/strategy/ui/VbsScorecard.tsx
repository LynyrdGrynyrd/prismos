'use client';

import { useId, useState, type FormEvent } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { AI_ADOPTION_NO_ECV, deriveFinancials, isActiveProject, isProductProject, reviewedGate, type PrismProject } from '@/modules/projects/model';
import {
  VBS_FACTORS,
  vbsBand,
  vbsDisagreements,
  vbsFactorScore,
  vbsGatekeeperMeans,
  vbsScoredCount,
  vbsTeamScoresVisible,
  vbsTotal,
  type ScorecardRater,
  type VbsBand,
  type VbsItemId,
} from '@/modules/strategy/model';
import { CITATIONS, CitationLink } from '@/shared/components/CitationLink';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { StatusBadge, type StatusTone } from '@/shared/components/StatusBadge';
import { NO_VALUE, formatCurrencyShort } from '@/shared/lib/format-utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import { VBS_ANCHORS } from './vbs-anchors';

const KIND = 'vbs-2023';

/** Each band as a status: a color, an icon and a word; the card states no go or kill. */
const BANDS: Record<VbsBand, { label: string; tone: StatusTone }> = {
  'below-60': { label: 'Below 60', tone: 'warning' },
  '60-65': { label: '60–65', tone: 'neutral' },
  '65-plus': { label: '65 or above', tone: 'success' },
};

const ROLE_LABEL = { gatekeeper: 'Gatekeeper', team: 'Team' } as const;

const ITEM_NAMES = new Map(
  VBS_FACTORS.flatMap((factor): { id: VbsItemId; name: string }[] => [...factor.items]).map((item) => [item.id, item.name]),
);
const oneDecimal = (value: number | null) => (value === null ? NO_VALUE : value.toFixed(1));

/** The ECV and PI at the gate under review, with the mean PI of active projects in the same resource unit, beside R1 and R2. */
function useReferenceFigures(project: PrismProject, gate: number): Partial<Record<VbsItemId, string>> {
  const projects = useStore((s) => s.prismProjects);
  const own = deriveFinancials(project, gate);
  // An AI-adoption peer has no PI, so the mean is of product projects (S-12).
  const peers = projects
    .filter(isActiveProject)
    .map((p) => deriveFinancials(p, reviewedGate(p)))
    .filter((f) => f.resourcesRemainingUnit === own.resourcesRemainingUnit && f.productivityIndex !== undefined);
  const meanPi = peers.length === 0 ? null : peers.reduce((sum, f) => sum + f.productivityIndex!, 0) / peers.length;
  if (!isProductProject(project)) return { R1: AI_ADOPTION_NO_ECV, R2: AI_ADOPTION_NO_ECV };
  return {
    R1: `Gate ${gate} ECV ${own.ecv === null ? NO_VALUE : formatCurrencyShort(own.ecv)}`,
    R2: `PI ${own.productivityIndex === undefined ? NO_VALUE : own.productivityIndex.toFixed(2)} · active mean ${meanPi === null ? NO_VALUE : meanPi.toFixed(2)}`,
  };
}

function AddRaterForm({ onAdd }: { onAdd: (name: string, role: ScorecardRater['role']) => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<ScorecardRater['role']>('gatekeeper');
  const [error, setError] = useState<string | null>(null);
  const nameId = useId();
  const roleId = useId();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim() === '') {
      setError('Enter a name');
      return;
    }
    onAdd(name.trim(), role);
    setName('');
    setError(null);
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
      <div className="flex min-w-48 flex-1 flex-col gap-1.5">
        <Label htmlFor={nameId}>Rater name</Label>
        <Input
          id={nameId}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? `${nameId}-error` : undefined}
        />
        {error && (
          <p id={`${nameId}-error`} className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <span id={roleId} className="text-sm font-medium">
          Role
        </span>
        <RadioGroup
          aria-labelledby={roleId}
          value={role}
          onValueChange={(value) => setRole(value as ScorecardRater['role'])}
          className="flex h-10 items-center gap-4"
        >
          {(['gatekeeper', 'team'] as const).map((value) => (
            <div key={value} className="flex items-center gap-1.5">
              <RadioGroupItem value={value} id={`${roleId}-${value}`} />
              <Label htmlFor={`${roleId}-${value}`} className="font-normal">
                {ROLE_LABEL[value]}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </div>
      <Button type="submit" variant="outline">
        <Plus className="h-4 w-4" aria-hidden="true" />
        Add Rater
      </Button>
    </form>
  );
}

/**
 * The Value-Based Scorecard for the gate a project's review decides (S-09), the gate its one-pager
 * shows: raters score ten items 0-10, and the results read the gatekeepers' mean. Kept apart from
 * PRISM: it never feeds Ps, ECV or PI.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1), Table 2.
 */
export function VbsScorecard({ project }: { project: PrismProject }) {
  const gate = reviewedGate(project);
  const { scorecard, saveScorecardRater, removeScorecardRater } = useStore(
    useShallow((s) => ({
      scorecard: s.scorecards.find(
        (candidate) => candidate.projectId === project.id && candidate.kind === KIND && candidate.gateNumber === gate,
      ),
      saveScorecardRater: s.saveScorecardRater,
      removeScorecardRater: s.removeScorecardRater,
    })),
  );
  const references = useReferenceFigures(project, gate);
  const raters = scorecard?.raters ?? [];
  const [chosenId, setChosenId] = useState<string | null>(null);
  const selected = raters.find((rater) => rater.id === chosenId) ?? raters[0];

  const means = vbsGatekeeperMeans(raters);
  const total = vbsTotal(means);
  const disagreements = vbsDisagreements(raters);
  const teamVisible = vbsTeamScoresVisible(raters);
  const band = total === null ? null : BANDS[vbsBand(total)];
  // Team scores stay hidden until every gatekeeper is done (2023): a team member scores blind.
  const blind = selected?.role === 'team' && !teamVisible;

  const score = (itemId: VbsItemId, value: number) => {
    if (!selected) return;
    saveScorecardRater(project.id, KIND, gate, {
      ...selected,
      scores: { ...selected.scores, [itemId]: value },
      scoredAt: new Date().toISOString(),
    });
  };

  return (
    <section aria-labelledby="vbs-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SectionHeader id="vbs-heading" title="Value-Based Scorecard" className="mb-0 flex-1" />
        <span className="text-sm font-medium">Gate {gate}</span>
        <CitationLink citations={CITATIONS.vbs} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <AddRaterForm
            onAdd={(name, role) => {
              const id = crypto.randomUUID();
              saveScorecardRater(project.id, KIND, gate, { id, name, role, scores: {}, scoredAt: new Date().toISOString() });
              setChosenId(id);
            }}
          />

          {raters.length > 0 && (
            <div role="group" aria-label="Raters" className="flex flex-wrap items-center gap-2">
              {raters.map((rater) => (
                <Button
                  key={rater.id}
                  type="button"
                  size="sm"
                  variant={rater.id === selected?.id ? 'default' : 'outline'}
                  aria-pressed={rater.id === selected?.id}
                  onClick={() => setChosenId(rater.id)}
                >
                  {rater.name} · {ROLE_LABEL[rater.role]}
                </Button>
              ))}
            </div>
          )}

          {selected && scorecard ? (
            <Card>
              <CardContent className="flex flex-col gap-5 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">
                      {selected.name} · {ROLE_LABEL[selected.role]} · {vbsScoredCount(selected.scores)} of 10 scored
                    </h3>
                    {blind && <p className="text-sm">Scores hidden until gatekeepers finish</p>}
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" aria-label={`Remove ${selected.name}`}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Remove
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remove {selected.name} and their scores?</AlertDialogTitle>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={() => {
                            removeScorecardRater(scorecard.id, selected.id);
                            setChosenId(null);
                          }}
                        >
                          Remove Rater
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>

                {VBS_FACTORS.map((factor) => (
                  <fieldset key={factor.id} className="flex flex-col gap-4">
                    <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      {factor.name}
                    </legend>
                    {factor.items.map((item) => {
                      const [low, mid, high] = VBS_ANCHORS[item.id];
                      return (
                        <div key={item.id} className="flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <span className="text-sm font-medium">{item.name}</span>
                            {references[item.id] && <span className="text-sm tabular-nums">{references[item.id]}</span>}
                            {disagreements.includes(item.id) && (
                              <span className="inline-flex items-center gap-1 text-sm font-medium">
                                <AlertTriangle className="h-4 w-4" style={{ color: 'var(--viz-warning)' }} aria-hidden="true" />
                                Disagreement
                              </span>
                            )}
                          </div>
                          <ScoreButtonGroup
                            label={item.name}
                            min={0}
                            value={blind ? null : (selected.scores[item.id] ?? null)}
                            onChange={(value) => score(item.id, value)}
                          />
                          <p className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                            <span>0 · {low}</span>
                            <span className="text-center">5 · {mid}</span>
                            <span className="text-right">10 · {high}</span>
                          </p>
                        </div>
                      );
                    })}
                  </fieldset>
                ))}
              </CardContent>
            </Card>
          ) : (
            <p className="text-sm text-muted-foreground">No raters yet.</p>
          )}
        </div>

        <Card aria-labelledby="vbs-results" role="region" className="h-fit">
          <CardContent className="flex flex-col gap-4 pt-6">
            <h3 id="vbs-results" className="font-semibold">
              Gatekeepers&apos; result
            </h3>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl font-semibold tabular-nums">{oneDecimal(total)}</span>
              <span className="text-sm text-muted-foreground">of 100</span>
              {band && <StatusBadge tone={band.tone}>{band.label}</StatusBadge>}
            </div>
            <p className="text-sm">{vbsScoredCount(means)} of 10 scored</p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
              {VBS_FACTORS.map((factor) => (
                <div key={factor.id} className="contents">
                  <dt>{factor.name}</dt>
                  <dd className="text-right tabular-nums">{oneDecimal(vbsFactorScore(factor.id, means))}</dd>
                </div>
              ))}
            </dl>

            {raters.length > 0 && (
              <table className="text-sm">
                <caption className="sr-only">Each rater&apos;s total</caption>
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th scope="col" className="font-normal">
                      Rater
                    </th>
                    <th scope="col" className="text-right font-normal">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {raters
                    .filter((rater) => rater.role === 'gatekeeper' || teamVisible)
                    .map((rater) => {
                      const own = vbsTotal(rater.scores);
                      return (
                        <tr key={rater.id}>
                          <th scope="row" className="py-0.5 text-left font-normal">
                            {rater.name} · {ROLE_LABEL[rater.role]}
                          </th>
                          <td className="py-0.5 text-right tabular-nums">
                            {own === null ? `${vbsScoredCount(rater.scores)} of 10` : own.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  {!teamVisible && raters.some((rater) => rater.role === 'team') && (
                    <tr>
                      <th scope="row" className="py-0.5 text-left font-normal">
                        Team
                      </th>
                      <td className="py-0.5 text-right">Hidden until gatekeepers finish</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}

            {disagreements.length > 0 && (
              <div className="flex flex-col gap-1 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="h-4 w-4" style={{ color: 'var(--viz-warning)' }} aria-hidden="true" />
                  Disagreement
                </span>
                <ul className="list-disc pl-6">
                  {disagreements.map((id) => (
                    <li key={id}>{ITEM_NAMES.get(id)}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

