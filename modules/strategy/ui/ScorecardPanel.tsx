'use client';

import { useId, useState, type FormEvent } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { reviewedGate, type PrismProject } from '@/modules/projects/model';
import {
  disagreements,
  gatekeeperMeans,
  scoredCount,
  teamScoresVisible,
  type ScorecardRater,
  type ScorecardRecord,
  type ScorecardScores,
} from '@/modules/strategy/model';
import { CitationLink, type Citation } from '@/shared/components/CitationLink';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { StatusBadge, type StatusTone } from '@/shared/components/StatusBadge';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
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
import { FieldError } from '@/shared/components/FieldError';

/** One scored item: its name and what 0, 5 and 10 mean. */
export interface ScorecardItem {
  id: string;
  name: string;
  anchors: readonly [string, string, string];
}

/** What sets one scorecard apart from another; the panel does the rest (VBS or SPARK). */
export interface ScorecardDefinition {
  kind: ScorecardRecord['kind'];
  title: string;
  /** Prefix for the panel's element ids, unique on the page. */
  idPrefix: string;
  citations: Citation[];
  /** The items in order, in named groups (the VBS factors) or one unnamed group. */
  sections: readonly { id: string; name?: string; items: readonly ScorecardItem[] }[];
  total: (scores: ScorecardScores) => number | null;
  /** A total's status: a color, an icon and a word. */
  band: (total: number) => { label: string; tone: StatusTone };
  /** Sub-scores shown under the total (the VBS factors). */
  factors?: (means: ScorecardScores) => readonly { name: string; value: number | null }[];
}

const ROLE_LABEL = { gatekeeper: 'Gatekeeper', team: 'Team' } as const;

const oneDecimal = (value: number | null) => (value === null ? NO_VALUE : value.toFixed(1));

/** Adds any rater by name or, given `self`, the signed-in member alone. */
function AddRaterForm({ self, onAdd }: { self?: string | undefined; onAdd: (name: string, role: ScorecardRater['role']) => void }) {
  const [name, setName] = useState(self ?? '');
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
      {self === undefined && (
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
            <FieldError id={`${nameId}-error`}>
              {error}
            </FieldError>
          )}
        </div>
      )}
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
        Add {self ?? 'Rater'}
      </Button>
    </form>
  );
}

/**
 * A scorecard for the gate a project's review decides, the gate its one-pager shows: raters score
 * each item 0-10, and the results read the gatekeepers' mean. Team scores stay hidden until every
 * gatekeeper is done, so a team member scores blind. `references` puts a figure beside an item.
 */
export function ScorecardPanel({
  project,
  definition,
  references = {},
}: {
  project: PrismProject;
  definition: ScorecardDefinition;
  references?: Partial<Record<string, string>>;
}) {
  const { kind, title, idPrefix, citations, sections, total: totalOf, band: bandOf, factors } = definition;
  const itemIds = sections.flatMap((section) => section.items.map((item) => item.id));
  const itemNames = new Map(sections.flatMap((section) => section.items.map((item) => [item.id, item.name] as const)));
  const gate = reviewedGate(project);
  const { scorecard, saveScorecardRater, removeScorecardRater } = useStore(
    useShallow((s) => ({
      scorecard: s.scorecards.find(
        (candidate) => candidate.projectId === project.id && candidate.kind === kind && candidate.gateNumber === gate,
      ),
      saveScorecardRater: s.saveScorecardRater,
      removeScorecardRater: s.removeScorecardRater,
    })),
  );
  // Scorecards save through a route that takes run:prism, and one row of their own from a member
  // without edit:projects.
  const canScore = useStore((s) => allows(s.viewerRole, 'run:prism'));
  const self = useStore((s) => (allows(s.viewerRole, 'edit:projects') ? null : s.viewer));
  const raters = scorecard?.raters ?? [];
  const canChange = (rater: ScorecardRater) => canScore && (self === null || rater.userId === self.id);
  const [chosenId, setChosenId] = useState<string | null>(null);
  // A rater a colleague removed leaves nobody selected: the next tap must not land in another's row.
  const selected = chosenId === null ? (raters.find(canChange) ?? raters[0]) : raters.find((rater) => rater.id === chosenId);

  const means = gatekeeperMeans(raters, itemIds);
  const total = totalOf(means);
  const flagged = disagreements(raters, itemIds);
  const teamVisible = teamScoresVisible(raters, itemIds);
  const band = total === null ? null : bandOf(total);
  // Team scores stay hidden until every gatekeeper is done (Cooper & Sommer 2023): a team member scores blind.
  const blind = selected?.role === 'team' && !teamVisible;
  const count = (scores: ScorecardScores) => `${scoredCount(scores, itemIds)} of ${itemIds.length}`;

  const score = (itemId: string, value: number) => {
    if (!selected) return;
    setChosenId(selected.id);
    saveScorecardRater(project.id, kind, gate, {
      ...selected,
      scores: { ...selected.scores, [itemId]: value },
      scoredAt: new Date().toISOString(),
    });
  };

  const row = (item: ScorecardItem) => {
    const [low, mid, high] = item.anchors;
    return (
      <div key={item.id} className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-sm font-medium">{item.name}</span>
          {references[item.id] && <span className="text-sm tabular-nums">{references[item.id]}</span>}
          {flagged.includes(item.id) && (
            <span className="inline-flex items-center gap-1 text-sm font-medium">
              <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
              Disagreement
            </span>
          )}
        </div>
        <ScoreButtonGroup
          label={item.name}
          min={0}
          value={blind ? null : (selected?.scores[item.id] ?? null)}
          onChange={(value) => score(item.id, value)}
        />
        <p className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
          <span>0 · {low}</span>
          <span className="text-center">5 · {mid}</span>
          <span className="text-right">10 · {high}</span>
        </p>
      </div>
    );
  };

  return (
    <section aria-labelledby={`${idPrefix}-heading`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SectionHeader id={`${idPrefix}-heading`} title={title} className="mb-0 flex-1" />
        <span className="text-sm font-medium">Gate {gate}</span>
        <CitationLink citations={citations} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          {canScore && (self === null || !raters.some(canChange)) && (
            <AddRaterForm
              self={self?.name}
              onAdd={(name, role) => {
                const id = newId();
                const owner = self === null ? {} : { userId: self.id };
                saveScorecardRater(project.id, kind, gate, { id, name, role, ...owner, scores: {}, scoredAt: new Date().toISOString() });
                setChosenId(id);
              }}
            />
          )}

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
                      {selected.name} · {ROLE_LABEL[selected.role]} · {count(selected.scores)} scored
                    </h3>
                    {blind && <p className="text-sm">Scores hidden until gatekeepers finish</p>}
                  </div>
                  {canChange(selected) && (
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
                            variant="destructive"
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
                  )}
                </div>

                {/* Read-only where the API would refuse the save. */}
                <fieldset disabled={!canChange(selected)} className="flex min-w-0 flex-col gap-5">
                  {sections.map((section) =>
                    section.name ? (
                      <fieldset key={section.id} className="flex flex-col gap-4">
                        <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                          {section.name}
                        </legend>
                        {section.items.map(row)}
                      </fieldset>
                    ) : (
                      <div key={section.id} className="flex flex-col gap-4">
                        {section.items.map(row)}
                      </div>
                    ),
                  )}
                </fieldset>
              </CardContent>
            </Card>
          ) : (
            raters.length === 0 && <p className="text-sm text-muted-foreground">No raters yet.</p>
          )}
        </div>

        <Card aria-labelledby={`${idPrefix}-results`} role="region" className="h-fit">
          <CardContent className="flex flex-col gap-4 pt-6">
            <h3 id={`${idPrefix}-results`} className="font-semibold">
              Gatekeepers&apos; result
            </h3>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl font-semibold tabular-nums">{oneDecimal(total)}</span>
              <span className="text-sm text-muted-foreground">of 100</span>
              {band && <StatusBadge tone={band.tone}>{band.label}</StatusBadge>}
            </div>
            <p className="text-sm">{count(means)} scored</p>
            {factors && (
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                {factors(means).map((factor) => (
                  <div key={factor.name} className="contents">
                    <dt>{factor.name}</dt>
                    <dd className="text-right tabular-nums">{oneDecimal(factor.value)}</dd>
                  </div>
                ))}
              </dl>
            )}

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
                      const own = totalOf(rater.scores);
                      return (
                        <tr key={rater.id}>
                          <th scope="row" className="py-0.5 text-left font-normal">
                            {rater.name} · {ROLE_LABEL[rater.role]}
                          </th>
                          <td className="py-0.5 text-right tabular-nums">{own === null ? count(rater.scores) : own.toFixed(1)}</td>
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

            {flagged.length > 0 && (
              <div className="flex flex-col gap-1 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                  Disagreement
                </span>
                <ul className="list-disc pl-6">
                  {flagged.map((id) => (
                    <li key={id}>{itemNames.get(id)}</li>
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
