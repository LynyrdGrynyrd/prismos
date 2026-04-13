'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/format-utils';
import { useLegacyPortfolioConfig } from '@/store/legacy-hooks';
import { useStore } from '@/store';
import type { GateDecisionOutcome } from '@/types/gate-decision';
import type { Project } from '@/types/project';

const OUTCOMES: GateDecisionOutcome[] = ['advance', 'hold', 'pivot', 'kill'];

function outcomeTone(outcome: GateDecisionOutcome) {
  return {
    advance: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
    hold: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
    pivot: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    kill: 'bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200',
  }[outcome];
}

export function GateDecisionsTab({ project }: { project: Project }) {
  const portfolioConfig = useLegacyPortfolioConfig();
  const decisions = useStore((state) => state.decisionsForProject(project.id));
  const addGateDecision = useStore((state) => state.addGateDecision);
  const [open, setOpen] = useState(false);
  const [gateId, setGateId] = useState(project.stageId);
  const [decision, setDecision] = useState<GateDecisionOutcome>('advance');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [rationale, setRationale] = useState('');
  const [keyMetrics, setKeyMetrics] = useState('');
  const [conditions, setConditions] = useState('');
  const [dissentingNotes, setDissentingNotes] = useState('');
  const [decidedBy, setDecidedBy] = useState('Director');
  const [prismEvaluationId, setPrismEvaluationId] = useState('');

  const stageTemplate = portfolioConfig?.stageTemplates.find((template) => template.id === project.stageTemplateId);
  const gateStages = useMemo(
    () => stageTemplate?.stages.filter((stage) => stage.gateRequired) ?? [],
    [stageTemplate],
  );

  const sortedDecisions = useMemo(
    () => decisions.slice().sort((left, right) => Date.parse(right.date) - Date.parse(left.date)),
    [decisions],
  );

  async function handleRecordDecision() {
    await addGateDecision({
      projectId: project.id,
      gateId,
      date,
      decision,
      rationale,
      keyMetrics: keyMetrics || undefined,
      conditions: conditions || undefined,
      dissentingNotes: dissentingNotes || undefined,
      decidedBy,
      prismEvaluationId: prismEvaluationId || undefined,
    });

    setRationale('');
    setKeyMetrics('');
    setConditions('');
    setDissentingNotes('');
    setPrismEvaluationId('');
    setOpen(false);
  }

  function gateLabel(currentGateId: string) {
    return stageTemplate?.stages.find((stage) => stage.id === currentGateId)?.name ?? currentGateId;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Gate Decisions</CardTitle>
        </div>
        <Button type="button" onClick={() => setOpen((current) => !current)}>
          {open ? 'Cancel' : 'Record Decision'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {open ? (
          <div className="grid gap-4 rounded-xl border border-border/60 bg-muted/30 p-4 lg:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium">Gate</p>
              <Select value={gateId} onValueChange={setGateId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select gate" />
                </SelectTrigger>
                <SelectContent>
                  {(gateStages.length > 0 ? gateStages : stageTemplate?.stages ?? []).map((stage) => (
                    <SelectItem key={stage.id} value={stage.id}>{stage.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Decision</p>
              <Select value={decision} onValueChange={(value) => setDecision(value as GateDecisionOutcome)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select decision" />
                </SelectTrigger>
                <SelectContent>
                  {OUTCOMES.map((outcome) => (
                    <SelectItem key={outcome} value={outcome}>{outcome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Decision Date</p>
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Decided By</p>
              <Input value={decidedBy} onChange={(event) => setDecidedBy(event.target.value)} />
            </div>

            <div className="space-y-2 lg:col-span-2">
              <p className="text-sm font-medium">Rationale</p>
              <Textarea className="min-h-[90px]" value={rationale} onChange={(event) => setRationale(event.target.value)} />
            </div>

            <div className="space-y-2 lg:col-span-2">
              <p className="text-sm font-medium">Key Metrics</p>
              <Textarea className="min-h-[72px]" value={keyMetrics} onChange={(event) => setKeyMetrics(event.target.value)} />
            </div>

            <div className="space-y-2 lg:col-span-2">
              <p className="text-sm font-medium">Conditions</p>
              <Textarea className="min-h-[72px]" value={conditions} onChange={(event) => setConditions(event.target.value)} />
            </div>

            <div className="space-y-2 lg:col-span-2">
              <p className="text-sm font-medium">Dissenting Notes</p>
              <Textarea className="min-h-[72px]" value={dissentingNotes} onChange={(event) => setDissentingNotes(event.target.value)} />
            </div>

            <div className="space-y-2 lg:col-span-2">
              <p className="text-sm font-medium">Linked PRISM Evaluation</p>
              <Select value={prismEvaluationId || '__none'} onValueChange={(value) => setPrismEvaluationId(value === '__none' ? '' : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Optional evaluation link" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No linked evaluation</SelectItem>
                  {project.evaluations.map((evaluation) => (
                    <SelectItem key={evaluation.id} value={evaluation.id}>{formatDate(evaluation.evaluationDate)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end lg:col-span-2">
              <Button type="button" onClick={handleRecordDecision} disabled={!rationale.trim() || !decidedBy.trim()}>
                Save Decision
              </Button>
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          {sortedDecisions.length > 0 ? sortedDecisions.map((entry) => (
            <div key={entry.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{gateLabel(entry.gateId)}</p>
                  <p className="text-sm text-muted-foreground">{formatDate(entry.date)} • {entry.decidedBy}</p>
                </div>
                <Badge className={outcomeTone(entry.decision)}>{entry.decision}</Badge>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{entry.rationale}</p>
              {entry.conditions ? <p className="mt-2 text-sm text-muted-foreground"><span className="font-medium text-foreground">Conditions:</span> {entry.conditions}</p> : null}
              {entry.keyMetrics ? <p className="mt-2 text-sm text-muted-foreground"><span className="font-medium text-foreground">Key Metrics:</span> {entry.keyMetrics}</p> : null}
              {entry.dissentingNotes ? <p className="mt-2 text-sm text-muted-foreground"><span className="font-medium text-foreground">Dissent:</span> {entry.dissentingNotes}</p> : null}
            </div>
          )) : <p className="text-sm text-muted-foreground">No gate decisions recorded for this project yet.</p>}
        </div>
      </CardContent>
    </Card>
  );
}
