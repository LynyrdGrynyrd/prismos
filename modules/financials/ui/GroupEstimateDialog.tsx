'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { useStore } from '@/composition/store';
import { DiscardDraftConfirm } from '@/shared/components/DiscardDraftConfirm';
import { FieldError } from '@/shared/components/FieldError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useUnloadWarning } from '@/shared/hooks/use-unload-warning';
import { formatCurrencyShort, formatPercent } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  EstimatedProbabilitySchema,
  GROUP_PROBABILITIES,
  MAX_ROUNDS,
  MIN_PEOPLE,
  groupAverage,
  lowToHigh,
  type EstimatedProbability,
  type GroupEstimate,
  type ProjectFinancials,
} from '@/modules/financials/model';
import { deriveFinancials, missingCosts, noEcvReason, openRisksBySeverity, type PrismProject } from '@/modules/projects/model';
import { RiskBandBadge } from '@/modules/projects/ui/risks/RiskBandBadge';
import { LaunchedSuccessTable } from './ProbabilityEstimators';

/** What an estimate is made on: the project's numbers, and the risks to weigh. */
export type EstimatedProject = Pick<PrismProject, 'financials' | 'gateNumber' | 'stage' | 'trackType' | 'risks'>;

/** Someone in the round. Their estimate, a whole percent, stays off the page until every seat has one. */
interface Seat {
  name: string;
  percent?: number;
}

const TOP_RISKS = 5;

const fractionsOf = (seats: readonly Seat[]) => lowToHigh(seats.flatMap(({ percent }) => (percent === undefined ? [] : [percent / 100])));
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Cooper's modified Delphi on one screen: each person's estimate goes in unseen, then all of them show at
 * once, with what their average does to the ECV. The group votes again or uses the average. The estimates
 * live here alone until `onUse` says they are stored: the meeting cannot be held again.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, sec. 5.1.
 */
export function GroupEstimateDialog({ project, onUse, onClose, returnFocus }: {
  project: EstimatedProject;
  /** Puts the average in the project; resolves to whether it is stored. */
  onUse: (patch: Partial<ProjectFinancials>) => Promise<boolean>;
  onClose: () => void;
  returnFocus: () => void;
}) {
  const id = useId();
  const usedBy = useStore((s) => s.viewer?.name);
  const [probability, setProbability] = useState<EstimatedProbability>('pc');
  const [earlier, setEarlier] = useState<Seat[][]>([]);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [shown, setShown] = useState(false);
  const [name, setName] = useState('');
  const [estimate, setEstimate] = useState('');
  /** Whose seat the form answers for, once Change or Answer picked it. */
  const [asking, setAsking] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ name?: string; estimate?: string }>({});
  const [saving, setSaving] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const estimateField = useRef<HTMLInputElement>(null);
  const roundTitle = useRef<HTMLParagraphElement>(null);

  const { symbol, field, question } = GROUP_PROBABILITIES[probability];
  const round = earlier.length + 1;
  const typing = name.trim() !== '' || estimate.trim() !== '';
  const dirty = typing || seats.length > 0 || earlier.length > 0;
  useUnloadWarning(dirty);

  /**
   * Makes the change, then goes to the next person still to answer, or to the name of a new one. At once: a
   * frame later, the first letters of someone who types on would be lost.
   */
  const thenNextSeat = (change: () => void) => {
    flushSync(change);
    (content.current?.querySelector<HTMLElement>('[data-waiting]') ?? nameField.current)?.focus();
  };
  // The button that showed the estimates is gone.
  useEffect(() => {
    if (shown) roundTitle.current?.focus();
  }, [shown]);

  /** The seats with the person in the form among them. Null when something is missing or wrong, which the form then names. */
  const seated = (): Seat[] | null => {
    const who = name.trim();
    const percent = /^\d{1,3}$/.test(estimate.trim()) ? Number(estimate) : Number.NaN;
    // A seat still waiting takes its answer under its own name; any other seat of that name is someone else's.
    const taken = seats.some((other) => other.name !== asking && sameName(other.name, who) && (other.percent !== undefined || asking !== null));
    const found: typeof errors = {
      ...(who === '' ? { name: 'Enter a name' } : taken ? { name: `${who} is already in` } : {}),
      // "0.4" would count as 0.4%, not 40%.
      ...(percent >= 0 && percent <= 100 ? {} : { estimate: 'Enter a whole percent from 0 to 100' }),
    };
    setErrors(found);
    if (found.name || found.estimate) {
      (found.name ? nameField : estimateField).current?.focus();
      return null;
    }
    const at = seats.findIndex((other) => (asking === null ? sameName(other.name, who) : other.name === asking));
    // Asked again as "ana", Ana is still one person.
    const answered = { name: asking === null ? (seats[at]?.name ?? who) : who, percent };
    return at === -1 ? [...seats, answered] : seats.map((other, index) => (index === at ? answered : other));
  };
  const take = (next: Seat[]) => {
    setSeats(next);
    clearForm();
  };
  const clearForm = () => {
    setName('');
    setEstimate('');
    setAsking(null);
    setErrors({});
  };

  const add = (event: FormEvent) => {
    event.preventDefault();
    const next = seated();
    if (next) thenNextSeat(() => take(next));
  };
  /** Asks a person again, without the number they gave. */
  const ask = (who: string) => {
    setName(who);
    setEstimate('');
    setAsking(who);
    setErrors({});
    estimateField.current?.focus();
  };
  const remove = (who: string) => {
    thenNextSeat(() => {
      setSeats(seats.filter((other) => other.name !== who));
      if (asking === who) clearForm();
    });
  };

  const everyoneIn = seats.length >= MIN_PEOPLE && seats.every(({ percent }) => percent !== undefined);
  const show = () => {
    // The last person's answer, typed and not added, belongs in the average too.
    if (typing) {
      const next = seated();
      if (!next) return;
      take(next);
    }
    setShown(true);
  };
  const nextRound = () => {
    thenNextSeat(() => {
      setEarlier([...earlier, seats]);
      setSeats(seats.map((person) => ({ name: person.name })));
      setShown(false);
    });
  };

  const rounds = [...earlier, seats].map(fractionsOf);
  const estimates = rounds.at(-1)!;
  const average = shown ? groupAverage(rounds) : null;

  const use = async (value: number) => {
    if (saving) return;
    setSaving(true);
    const now = new Date().toISOString();
    const record: GroupEstimate = {
      id: newId(),
      probability,
      people: [...new Set([...earlier, seats].flat().map((person) => person.name))],
      rounds,
      before: project.financials[field],
      usedAt: now,
      ...(usedBy === undefined ? {} : { usedBy }),
    };
    const stored = await onUse({
      [field]: value,
      probabilitiesSetAt: now,
      groupEstimates: [...(project.financials.groupEstimates ?? []), record],
    });
    setSaving(false);
    if (stored) onClose();
  };

  const close = () => (dirty ? setConfirmingDiscard(true) : onClose());

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && close()}>
        <DialogContent
          ref={content}
          onInteractOutside={(event) => {
            if (dirty) event.preventDefault();
          }}
          onCloseAutoFocus={returnFocus}
        >
          <DialogHeader>
            <DialogTitle>Group Estimate</DialogTitle>
            <DialogDescription>Cooper (2023), modified Delphi</DialogDescription>
          </DialogHeader>

          <div role="group" aria-label="Probability" className="flex gap-1">
            {EstimatedProbabilitySchema.options.map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={probability === option ? 'default' : 'outline'}
                aria-pressed={probability === option}
                // An answer belongs to the question it was given to.
                disabled={probability !== option && (seats.length > 0 || earlier.length > 0)}
                onClick={() => setProbability(option)}
              >
                {GROUP_PROBABILITIES[option].symbol}
              </Button>
            ))}
          </div>
          <p className="font-medium">{question}</p>

          <p ref={roundTitle} tabIndex={-1} className="rounded-sm text-sm font-semibold outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            Round {round}
            {average !== null && ` · ${seats.length} people`}
          </p>

          {average === null ? (
            <>
              <form noValidate onSubmit={add} className="flex flex-wrap items-start gap-3">
                <div className="flex min-w-24 flex-1 flex-col gap-1.5">
                  <Label htmlFor={`${id}-name`}>Name</Label>
                  <Input
                    id={`${id}-name`}
                    ref={nameField}
                    autoFocus
                    autoComplete="off"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    aria-invalid={errors.name !== undefined}
                    aria-describedby={errors.name ? `${id}-name-error` : undefined}
                  />
                  {errors.name && <FieldError id={`${id}-name-error`}>{errors.name}</FieldError>}
                </div>
                <div className="flex w-28 flex-col gap-1.5">
                  <Label htmlFor={`${id}-estimate`}>Estimate (%)</Label>
                  <Input
                    id={`${id}-estimate`}
                    ref={estimateField}
                    // Off, or the browser offers the numbers others typed.
                    autoComplete="off"
                    inputMode="numeric"
                    className="tabular-nums"
                    value={estimate}
                    onChange={(event) => setEstimate(event.target.value)}
                    aria-invalid={errors.estimate !== undefined}
                    aria-describedby={errors.estimate ? `${id}-estimate-error` : undefined}
                  />
                  {errors.estimate && <FieldError id={`${id}-estimate-error`}>{errors.estimate}</FieldError>}
                </div>
                <Button type="submit" variant="outline" className="mt-5">Add</Button>
              </form>

              {seats.length > 0 && (
                <ul aria-label="People" className="flex flex-col divide-y">
                  {seats.map((person) => {
                    const waiting = person.percent === undefined;
                    return (
                      <li key={person.name} className="flex flex-wrap items-center gap-2 py-1.5">
                        <span className="min-w-0 flex-1 break-words text-sm">{person.name}</span>
                        <StatusBadge tone={waiting ? 'neutral' : 'success'}>{waiting ? 'Waiting' : 'In'}</StatusBadge>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8"
                          data-waiting={waiting || undefined}
                          aria-label={waiting ? `Answer for ${person.name}` : `Change ${person.name}'s estimate`}
                          onClick={() => ask(person.name)}
                        >
                          {waiting ? 'Answer' : 'Change'}
                        </Button>
                        <Button type="button" size="sm" variant="ghost" className="h-8" aria-label={`Remove ${person.name}`} onClick={() => remove(person.name)}>
                          Remove
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={close}>Cancel</Button>
                <Button type="button" disabled={!everyoneIn} onClick={show}>Show estimates</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <ul aria-label="Estimates, low to high" className="flex flex-wrap gap-2">
                  {estimates.map((value, index) => (
                    <li key={index} className="rounded-md border px-2 py-1 text-sm tabular-nums">{formatPercent(value * 100, 0)}</li>
                  ))}
                </ul>
                <p className="text-sm">
                  Average <span className="font-semibold tabular-nums">{formatPercent(average * 100)}</span>
                </p>
              </div>
              {probability === 'pc' && <LaunchedSuccessTable />}
              <TopOpenRisks project={project} />
              <EcvEffect project={project} symbol={symbol} field={field} average={average} low={estimates[0]!} high={estimates.at(-1)!} />
              <DialogFooter>
                <Button type="button" variant={round === 1 ? 'outline' : 'default'} disabled={saving} onClick={() => void use(average)}>
                  Use {formatPercent(average * 100)}
                </Button>
                {round < MAX_ROUNDS && (
                  <Button type="button" variant={round === 1 ? 'default' : 'outline'} disabled={saving} onClick={nextRound}>
                    Round {round + 1}
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      <DiscardDraftConfirm
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title="Discard this group estimate?"
        onDiscard={onClose}
        returnFocus={() => content.current?.focus()}
      />
    </>
  );
}

/** The project's worst open risks by name, for the discussion between two rounds. */
function TopOpenRisks({ project }: { project: EstimatedProject }) {
  const id = useId();
  const risks = openRisksBySeverity(project.risks ?? []).slice(0, TOP_RISKS);
  return (
    <div className="flex flex-col gap-2">
      <p id={id} className="text-sm font-medium">Open risks</p>
      {risks.length === 0 ? (
        <p className="text-sm text-muted-foreground">None</p>
      ) : (
        <ul aria-labelledby={id} className="flex flex-col gap-1">
          {risks.map((risk) => (
            <li key={risk.id} className="flex items-start gap-2 text-sm">
              <RiskBandBadge risk={risk} />
              <span className="min-w-0 break-words">{risk.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** What the average does to the ECV, and how far the lowest and the highest estimate would move it. */
function EcvEffect({ project, symbol, field, average, low, high }: {
  project: EstimatedProject;
  symbol: string;
  field: (typeof GROUP_PROBABILITIES)[EstimatedProbability]['field'];
  average: number;
  low: number;
  high: number;
}) {
  const ecvAt = (value: number) => deriveFinancials({ ...project, financials: { ...project.financials, [field]: value } }).ecv;
  const now = project.financials[field];
  const [before, after, atLow, atHigh] = [now, average, low, high].map(ecvAt);
  const reason = noEcvReason(project);
  const missing = missingCosts(project);
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg border bg-muted/50 p-3 text-sm">
      <dt>{symbol}</dt>
      <dd className="font-semibold tabular-nums">{formatPercent(now * 100)} → {formatPercent(average * 100)}</dd>
      <dt>ECV</dt>
      {before == null || after == null || atLow == null || atHigh == null ? (
        <dd className="text-muted-foreground">{reason}</dd>
      ) : (
        <dd className="tabular-nums">
          <span className="font-semibold">{formatCurrencyShort(before)} → {formatCurrencyShort(after)}</span>
          {low !== high && (
            <span className="block text-xs text-muted-foreground">
              From {formatCurrencyShort(atLow)} at {formatPercent(low * 100, 0)} to {formatCurrencyShort(atHigh)} at {formatPercent(high * 100, 0)}
            </span>
          )}
          {missing && <span className="block text-xs text-muted-foreground">{missing}: counted as $0.</span>}
        </dd>
      )}
    </dl>
  );
}
