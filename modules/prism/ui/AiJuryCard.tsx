'use client';

import { memo, useId, useState, type FormEvent, type ReactNode } from 'react';
import { useShallow } from 'zustand/shallow';
import { AlertTriangle, Check, ChevronRight, ClipboardCopy } from 'lucide-react';
import {
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { ticksWithin } from '@/shared/components/charts/scale';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { formatDate, formatSigned, NO_VALUE } from '@/shared/lib/format-utils';
import { cn } from '@/shared/lib/utils';
import { useStore } from '@/composition/store';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { CORE_STUDY_MODELS, JURY_AGREEMENT_BAND, JURY_GAP_FLAG, type AiJury } from '@/modules/prism/model/ai-jury';
import { calculateCriterionScore, raterResult, scoredCriteria } from '@/modules/prism/model/prism-calculator';
import { PRISM_CRITERIA, PRISM_GATE_CUTOFF } from '@/modules/prism/model/prism-criteria';
import type { PsModelConfig } from '@/modules/prism/model/ps-model';
import { promptOf } from '@/modules/prism/model/prompt-records';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { newId } from '@/shared/lib/new-id';
import { AI_MODEL_NAME_MAX, newRisk, type AiRunOutput, type PrismEvaluationModel, type PrismRater, type PrismRaterScores, type ProjectRisk, type RiskLevel } from '@/modules/projects/model';
import { allows } from '@/platform/auth/permissions';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { useOpenerFocus } from '@/shared/hooks/use-opener-focus';

export interface AiJuryCardProps {
  projectId: string;
  evaluationId: string;
  evaluation: Pick<PrismEvaluationModel, 'raters' | 'raterScores' | 'calculations' | 'prompts'>;
  jury: AiJury;
  psModel: PsModelConfig;
}


/** The finding: the consensus against the team, or why there is none. */
function juryTitle(jury: AiJury, teamTotal: number | null, scoredCriteria: number): string {
  if (jury.votes.length === 0) {
    const runs = jury.noModel.length + jury.incomplete.length;
    return `${runs} AI Run${runs === 1 ? '' : 's'}, None in the Jury Yet`;
  }
  if (jury.votes.length === 1) return '1 Model So Far: A Jury Needs 2';
  if (jury.consensus === null) {
    const totals = jury.votes.map((v) => v.total);
    return `No AI Consensus: Models ${Math.round(Math.max(...totals) - Math.min(...totals))} Points Apart`;
  }
  const consensus = jury.consensus.toFixed(1);
  if (jury.gap === null || teamTotal === null) return `AI Consensus ${consensus}; Team ${scoredCriteria} of 7 Scored`;
  const gap = Math.abs(jury.gap).toFixed(1);
  if (gap === '0.0') return `AI Consensus ${consensus}, Level with the Team`;
  return `AI Consensus ${consensus}, ${gap} ${jury.gap > 0 ? 'Below' : 'Above'} the Team`;
}

const warningIcon = <AlertTriangle role="img" aria-label="Warning" className="h-3.5 w-3.5 shrink-0 text-warning" />;

/**
 * The AI jury: one vote per model, the consensus of the models that agree, and the
 * team's gap from it, on a total-score axis with Cooper's 65-point gate cut-off.
 * AI runs never enter the team's score.
 *
 * @see Cooper, R.G. (2026). "Finding the CORE: How an AI Meta-Construct Sharpens
 *      New-Product Investment Decisions." Product Development Institute.
 */
export const AiJuryCard = memo(function AiJuryCard({ projectId, evaluationId, evaluation, jury, psModel }: AiJuryCardProps) {
  const setPrismRaterModel = useStore((s) => s.setPrismRaterModel);
  // A run without a model was saved before runs named one or whose they are: a project edit.
  const canSetModel = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const modelsListId = useId();
  const { totalScore: teamTotal, ps: teamPs, scoredCriteria } = evaluation.calculations;
  const title = juryTitle(jury, teamTotal, scoredCriteria);

  const ratersById = new Map(evaluation.raters.map((r) => [r.id, r]));
  // Kept here, by rater, so an open run stays open when it moves between the groups below.
  const [openRuns, setOpenRuns] = useState<ReadonlySet<string>>(new Set());
  const toggleRun = (id: string) =>
    setOpenRuns((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const runProps = (rater: PrismRater) => ({ projectId, rater, evaluation, open: openRuns.has(rater.id), onToggle: () => toggleRun(rater.id) });

  // Rows are keyed by rater, so a model named "Team" keeps its own row.
  const points = [
    ...jury.votes.map((v) => ({
      key: `vote:${v.raterId}`,
      label: v.model,
      x: v.total,
      fill: v.inBand ? 'var(--viz-context)' : 'var(--viz-warning)',
      text: v.inBand ? v.total.toFixed(1) : `${v.total.toFixed(1)} Outside band`,
    })),
    ...(teamTotal === null ? [] : [{ key: 'team', label: 'Team', x: teamTotal, fill: 'var(--viz-emphasis)', text: teamTotal.toFixed(1) }]),
  ];
  const labels = new Map(points.map((p) => [p.key, p.label]));
  const values = [...points.map((p) => p.x), PRISM_GATE_CUTOFF];
  const lo = Math.max(0, Math.floor((Math.min(...values) - 5) / 10) * 10);
  const hi = Math.min(100, Math.ceil((Math.max(...values) + 5) / 10) * 10);
  const ticks = ticksWithin(lo, hi, 10);
  // Under 2 models there is no jury to agree; 2 or more that disagree have no consensus.
  const noConsensus = jury.median === null ? NO_VALUE : (
    <span className="inline-flex items-center gap-1">
      {warningIcon}
      <span>No consensus</span>
    </span>
  );

  // A size container as wide as the visible table, so an open run fits the screen (100cqw).
  return (
    <ChartFrame
      className="@container"
      title={title}
      subtitle="PRISM total score, out of 100"
      notes={`One vote per model: its latest run scored on every sub-factor. A model agrees when it is less than ${JURY_AGREEMENT_BAND} points from the median model, and a team gap of ${JURY_GAP_FLAG} points or more is flagged (Pippin conventions). The line at ${PRISM_GATE_CUTOFF} is the gate cut-off Cooper reports. ${PS_DISCLAIMER}`}
      {...(jury.votes.length >= 2 && {
        table: {
          columns: [{ label: 'Rater' }, { label: 'Total', numeric: true }],
          rows: points.map((p) => [p.label, p.x.toFixed(1)]),
        },
      })}
    >
      {jury.votes.length >= 2 && (
        <ResponsiveContainer width="100%" height={points.length * 36 + 48}>
          <ScatterChart margin={{ left: 0, right: 24, top: 36, bottom: 4 }} aria-label={title}>
            <XAxis
              type="number"
              dataKey="x"
              domain={[lo, hi]}
              ticks={ticks}
              tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
              stroke="var(--viz-axis)"
            />
            <YAxis
              type="category"
              dataKey="key"
              tickFormatter={(key: string) => labels.get(key) ?? key}
              width={110}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: 'var(--color-foreground)' }}
            />
            <ZAxis range={[90, 90]} />
            <Tooltip
              cursor={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as (typeof points)[number] | undefined;
                if (!active || !point) return null;
                return (
                  <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-md">
                    {point.label}: {point.x.toFixed(1)}
                  </div>
                );
              }}
            />
            {/* The two line labels sit at different heights, so they never overlap. */}
            <ReferenceLine
              x={PRISM_GATE_CUTOFF}
              stroke="var(--viz-axis)"
              strokeDasharray="4 3"
              label={{ value: `Cut-off ${PRISM_GATE_CUTOFF}`, position: 'top', offset: 20, fontSize: 11, fill: 'var(--color-muted-foreground)' }}
            />
            {jury.consensus !== null && (
              <ReferenceLine
                x={jury.consensus}
                stroke="var(--viz-emphasis)"
                label={{ value: `Consensus ${jury.consensus.toFixed(1)}`, position: 'top', offset: 5, fontSize: 11, fill: 'var(--color-foreground)' }}
              />
            )}
            <Scatter data={points} isAnimationActive={false}>
              {points.map((p) => (
                <Cell key={p.key} fill={p.fill} />
              ))}
              <LabelList dataKey="text" position="right" fontSize={11} fill="var(--color-foreground)" />
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      )}

      <datalist id={modelsListId}>
        {CORE_STUDY_MODELS.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      {/* The scroller on a phone, focusable so the keyboard can scroll it; the Table's own wrapper stays still. */}
      <div
        role="region"
        aria-label="AI jury runs"
        tabIndex={0}
        className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring [&>div]:overflow-visible"
      >
        <Table className="text-xs">
          <TableHeader>
            <TableRow>
              <TableHead>Rater</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">{PS_PRISM_LABEL}</TableHead>
              <TableHead>In band</TableHead>
              <TableHead className="text-right">Stated SD</TableHead>
              <TableHead>Pasted</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jury.votes.map((v) => {
              const inBand = v.inBand ? 'Yes' : (
                <span className="flex items-center gap-1">
                  {warningIcon}
                  <span>Outside band</span>
                </span>
              );
              return (
                <RunRows key={v.raterId} {...runProps(ratersById.get(v.raterId)!)} label={v.model} nameClassName="font-medium">
                  <TableCell className="text-right tabular-nums">{v.total.toFixed(1)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatPs(v.ps)}</TableCell>
                  <TableCell>{jury.median === null ? NO_VALUE : inBand}</TableCell>
                </RunRows>
              );
            })}
            {jury.superseded.map((id) => {
              const rater = ratersById.get(id)!;
              // A superseded run was a complete vote, so it has a total.
              const { total, ps } = raterResult(rater, evaluation.raterScores, psModel);
              return (
                <RunRows key={id} {...runProps(rater)} label={rater.name} className="text-muted-foreground">
                  <TableCell className="text-right tabular-nums">{total === null ? NO_VALUE : total.toFixed(1)}</TableCell>
                  <TableCell className="text-right tabular-nums">{ps === null ? NO_VALUE : formatPs(ps)}</TableCell>
                  <TableCell>Superseded</TableCell>
                </RunRows>
              );
            })}
            {jury.incomplete.map((id) => {
              const rater = ratersById.get(id)!;
              return (
                <RunRows key={id} {...runProps(rater)} label={rater.name} className="text-muted-foreground">
                  <TableCell className="text-right">{NO_VALUE}</TableCell>
                  <TableCell className="text-right">{NO_VALUE}</TableCell>
                  <TableCell>Not in jury: not every sub-factor scored</TableCell>
                </RunRows>
              );
            })}
            {jury.noModel.map((id) => {
              const rater = ratersById.get(id)!;
              return (
                <RunRows key={id} {...runProps(rater)} label={rater.name} className="text-muted-foreground">
                  <TableCell className="text-right">{NO_VALUE}</TableCell>
                  <TableCell className="text-right">{NO_VALUE}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <span>Not in jury: model not recorded</span>
                      {canSetModel && (
                        <SetModelForm
                          raterName={rater.name}
                          listId={modelsListId}
                          onSet={(model) => setPrismRaterModel(projectId, evaluationId, id, model)}
                        />
                      )}
                    </div>
                  </TableCell>
                </RunRows>
              );
            })}
            <TableRow className="border-t-2">
              <TableCell className="font-medium">Consensus</TableCell>
              <TableCell className="text-right tabular-nums">
                {jury.consensus === null ? noConsensus : jury.consensus.toFixed(1)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {jury.consensusPs === null ? NO_VALUE : formatPs(jury.consensusPs)}
              </TableCell>
              <TableCell>{NO_VALUE}</TableCell>
              <TableCell className="text-right">{NO_VALUE}</TableCell>
              <TableCell>{NO_VALUE}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Spread (SD)</TableCell>
              <TableCell className="text-right tabular-nums">{jury.spread === null ? NO_VALUE : jury.spread.toFixed(1)}</TableCell>
              <TableCell className="text-right">{NO_VALUE}</TableCell>
              <TableCell>{NO_VALUE}</TableCell>
              <TableCell className="text-right">{NO_VALUE}</TableCell>
              <TableCell>{NO_VALUE}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Team</TableCell>
              <TableCell className="text-right tabular-nums">
                {teamTotal === null ? `${scoredCriteria} of 7 scored` : teamTotal.toFixed(1)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{teamPs === null ? NO_VALUE : formatPs(teamPs)}</TableCell>
              <TableCell>{NO_VALUE}</TableCell>
              <TableCell className="text-right">{NO_VALUE}</TableCell>
              <TableCell>{NO_VALUE}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Gap (team − consensus)</TableCell>
              <TableCell className="text-right tabular-nums">{jury.gap === null ? NO_VALUE : formatSigned(jury.gap)}</TableCell>
              <TableCell className="text-right">{NO_VALUE}</TableCell>
              <TableCell>
                {jury.gapFlagged ? (
                  <span className="flex items-center gap-1">
                    {warningIcon}
                    <span>Probe the gap</span>
                  </span>
                ) : (
                  NO_VALUE
                )}
              </TableCell>
              <TableCell className="text-right">{NO_VALUE}</TableCell>
              <TableCell>{NO_VALUE}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </ChartFrame>
  );
});

/**
 * One AI run's row: its name, the cells between, its stated SD and when it was pasted. A run that
 * kept its AI-PRISM output opens a row below with it.
 */
function RunRows({
  projectId,
  rater,
  label,
  evaluation,
  open,
  onToggle,
  className,
  nameClassName,
  children,
}: {
  projectId: string;
  rater: PrismRater;
  label: string;
  evaluation: Pick<PrismEvaluationModel, 'raterScores' | 'prompts'>;
  open: boolean;
  onToggle: () => void;
  className?: string;
  nameClassName?: string;
  children: ReactNode;
}) {
  const detailsId = useId();
  const output = rater.aiRun?.output;
  return (
    <>
      <TableRow className={className}>
        <TableCell className={nameClassName}>
          {output ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={open ? detailsId : undefined}
              onClick={onToggle}
              className="-mx-1 inline-flex items-center gap-1 rounded px-1 text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRight className={cn('h-3.5 w-3.5 shrink-0 transition-transform', open && 'rotate-90')} aria-hidden="true" />
              {label}
            </button>
          ) : (
            label
          )}
        </TableCell>
        {children}
        <TableCell className="text-right tabular-nums">{output?.totalSd === undefined ? NO_VALUE : `±${output.totalSd.toFixed(1)}`}</TableCell>
        <PastedCell rater={rater} label={label} evaluation={evaluation} />
      </TableRow>
      {output && open && (
        <TableRow id={detailsId} className="hover:bg-transparent">
          <TableCell colSpan={6} className="bg-muted/30">
            {/* Held at the visible width while the table scrolls sideways. */}
            <div className="sticky left-4 max-w-[calc(100cqw-2rem)]">
              <AiRunDetails projectId={projectId} rater={rater} raterScores={evaluation.raterScores} output={output} />
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

const LEVEL_TEXT: Record<RiskLevel, string> = { low: 'Low', medium: 'Medium', high: 'High' };
/** One empty list, so the store selector returns the same value while a project has no register. */
const NO_RISKS: readonly ProjectRisk[] = [];

/**
 * What an AI run said beyond its scores: each criterion score with the model's stated SD,
 * its reasoning, strengths, weaknesses, bear case, risk register, next steps and recommendation.
 *
 * @see Cooper, R.G. & Brem, A. (2026). "Stage-Gate Agentic." Table 1, tools 13 and 15.
 */
function AiRunDetails({ projectId, rater, raterScores, output }: { projectId: string; rater: PrismRater; raterScores: PrismRaterScores[]; output: AiRunOutput }) {
  const { register, updatePrismProject } = useStore(
    useShallow((s) => ({ register: s.prismProjects.find((p) => p.id === projectId)?.risks ?? NO_RISKS, updatePrismProject: s.updatePrismProject })),
  );
  // Adding saves the project, which takes edit:projects, as the API has it.
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const registered = new Set(register.map((risk) => risk.title));
  const InRegisterIcon = STATUS_TONE.success.Icon;
  // Add swaps its button for the status; focus follows it there, not to <body>.
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const scored = scoredCriteria(raterScores.filter((rs) => rs.raterId === rater.id));
  const reasoning = output.reasoning;
  const list = (title: string, items: string[] | undefined, Tag: 'ul' | 'ol' = 'ul') =>
    items && (
      <section>
        <h4 className="mb-1 font-semibold">{title}</h4>
        <Tag className={cn('grid gap-0.5 pl-4', Tag === 'ul' ? 'list-disc' : 'list-decimal')}>
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </Tag>
      </section>
    );
  const text = (title: string, value: string | undefined) =>
    value && (
      <section>
        <h4 className="mb-1 font-semibold">{title}</h4>
        <p>{value}</p>
      </section>
    );
  return (
    <div className="grid grid-cols-1 gap-4 py-1 text-xs text-foreground">
      <Table className="text-xs">
        <TableHeader>
          <TableRow>
            <TableHead className="h-8 px-2">Criterion</TableHead>
            <TableHead className="h-8 px-2 text-right">Score</TableHead>
            <TableHead className="h-8 px-2 text-right">Stated SD</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {PRISM_CRITERIA.map((c) => {
            const complete = scored.includes(c);
            const sd = output.factorSd?.[c.id];
            return (
              <TableRow key={c.id}>
                <TableCell className="px-2 py-1.5">{c.name}</TableCell>
                <TableCell className="px-2 py-1.5 text-right tabular-nums">
                  {complete ? calculateCriterionScore([rater], raterScores, c.id).toFixed(1) : NO_VALUE}
                </TableCell>
                <TableCell className="px-2 py-1.5 text-right tabular-nums">{sd === undefined ? NO_VALUE : `±${sd.toFixed(1)}`}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {reasoning && (
        <section>
          <h4 className="mb-1 font-semibold">Reasoning</h4>
          <dl className="grid gap-1">
            {PRISM_CRITERIA.flatMap((c) => c.subFactors).filter((sf) => reasoning[sf.id] !== undefined).map((sf) => (
              <div key={sf.id}>
                <dt className="inline font-medium">{sf.id} {sf.name}: </dt>
                <dd className="inline">{reasoning[sf.id]}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {list('Strengths', output.strengths)}
      {list('Weaknesses', output.weaknesses)}
      {text('Bear case', output.bearCase)}
      {output.risks && (
        <section>
          <h4 className="mb-1 font-semibold">Risk register</h4>
          <Table className="text-xs">
            <TableHeader>
              <TableRow>
                <TableHead className="h-8 min-w-40 px-2">Risk</TableHead>
                <TableHead className="h-8 px-2">Likelihood</TableHead>
                <TableHead className="h-8 px-2">Impact</TableHead>
                <TableHead className="h-8 min-w-40 px-2">Mitigation</TableHead>
                <TableHead className="h-8 px-2">Register</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {output.risks.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="px-2 py-1.5">{r.risk}</TableCell>
                  <TableCell className="px-2 py-1.5">{LEVEL_TEXT[r.likelihood]}</TableCell>
                  <TableCell className="px-2 py-1.5">{LEVEL_TEXT[r.impact]}</TableCell>
                  <TableCell className="px-2 py-1.5">{r.mitigation}</TableCell>
                  <TableCell className="px-2 py-1.5">
                    {registered.has(r.risk) ? (
                      <span
                        ref={justAdded === r.risk ? (element) => element?.focus() : undefined}
                        tabIndex={justAdded === r.risk ? -1 : undefined}
                        onBlur={() => setJustAdded(null)}
                        className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-sm', STATUS_TONE.success.text)}
                      >
                        <InRegisterIcon className="h-3 w-3" aria-hidden="true" />
                        In register
                      </span>
                    ) : canEdit ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        aria-label={`Add ${r.risk} to the register`}
                        onClick={() => {
                          setJustAdded(r.risk);
                          updatePrismProject(projectId, {
                            risks: [
                              ...register,
                              {
                                id: newId(),
                                ...newRisk({ title: r.risk, category: 'other', likelihood: r.likelihood, impact: r.impact, mitigation: r.mitigation }, new Date().toISOString()),
                              },
                            ],
                          });
                        }}
                      >
                        Add
                      </Button>
                    ) : (
                      NO_VALUE
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
      {list('Next steps', output.nextSteps, 'ol')}
      {text('Recommendation', output.recommendation)}
    </div>
  );
}

function SetModelForm({ raterName, listId, onSet }: { raterName: string; listId: string; onSet: (model: string) => void }) {
  const [model, setModel] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (model.trim() !== '') onSet(model.trim());
  };
  return (
    <form onSubmit={submit} data-editing={model.trim() !== ''} className="flex items-center gap-1.5">
      <Input
        aria-label={`Model for ${raterName}`}
        list={listId}
        value={model}
        maxLength={AI_MODEL_NAME_MAX}
        onChange={(e) => setModel(e.target.value)}
        className="h-7 w-36 md:text-xs"
      />
      <Button type="submit" size="sm" variant="outline" className="h-7 text-xs" disabled={model.trim() === ''}>
        Set model
      </Button>
    </form>
  );
}

/**
 * When an AI run was pasted, entered or sent by an agent, with read-only views of the prompt it answered and the output as
 * pasted. A run saved before the audit trail shows a dash.
 */
function PastedCell({
  rater,
  label,
  evaluation,
}: {
  rater: PrismRater;
  label: string;
  evaluation: Pick<PrismEvaluationModel, 'prompts'>;
}) {
  const [viewing, setViewing] = useState<{ title: string; text: string } | null>(null);
  const run = rater.aiRun;
  if (!run) return <TableCell>{NO_VALUE}</TableCell>;
  const prompt = promptOf(evaluation, rater);
  return (
    <TableCell>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="whitespace-nowrap">
          {run.source !== 'paste' && (run.source === 'agent' ? 'Sent by an agent ' : 'Entered ')}
          {formatDate(run.pastedAt)}
        </span>
        {prompt && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            aria-label={`View prompt for ${label}`}
            onClick={() => setViewing({ title: `Prompt answered by ${label}`, text: prompt.text })}
          >
            Prompt
          </Button>
        )}
        {run.rawOutput !== undefined && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            aria-label={`View pasted output for ${label}`}
            onClick={() => setViewing({ title: `Output pasted from ${label}`, text: run.rawOutput! })}
          >
            Output
          </Button>
        )}
      </div>
      {viewing && <ReadOnlyTextDialog title={viewing.title} text={viewing.text} onClose={() => setViewing(null)} />}
    </TableCell>
  );
}

/** A stored prompt or pasted output, read-only, with a copy button. */
function ReadOnlyTextDialog({ title, text, onClose }: { title: string; text: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const { focusHandlers: openerFocus } = useOpenerFocus();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-w-2xl flex-col" aria-describedby={undefined} {...openerFocus}>
        <DialogHeader className="flex-row items-center justify-between gap-3 pr-8">
          <DialogTitle className="text-base">{title}</DialogTitle>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={async () => setCopied(await copyToClipboard(text))}
          >
            {copied ? <Check className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> : <ClipboardCopy className="mr-1 h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </DialogHeader>
        <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 font-mono text-xs" tabIndex={0}>
          {text}
        </pre>
      </DialogContent>
    </Dialog>
  );
}
