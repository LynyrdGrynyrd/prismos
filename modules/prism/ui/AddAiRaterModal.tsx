'use client';

/**
 * AddAiRaterModal — lets users paste structured AI output as a new PRISM rater.
 *
 * Two tabs:
 *   1. "Paste JSON"   — parse AiScoresJsonSchema, validate 20 sub-factor IDs, keep the AI-PRISM sections (P-04)
 *   2. "Manual Entry" — 7 accordion sections, ScoreButtonGroup per sub-factor
 *
 * On save: calls addPrismRaterWithScores from prism-evaluation-slice.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Loader2, XCircle } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Textarea } from '@/shared/ui/textarea';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { ScoreAnchors } from '@/shared/components/ScoreAnchors';
import { cn } from '@/shared/lib/utils';
import { raterResult } from '@/modules/prism/model/prism-calculator';
import { CORE_STUDY_MODELS } from '@/modules/prism/model/ai-jury';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { useStore } from '@/composition/store';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import type { CriterionDefinition } from '@/modules/prism/model/prism-criteria';
import { AI_MODEL_NAME_MAX, AI_RUN_PASTE_MAX, AiRunOutputSchema, AiScoresJsonSchema } from '@/modules/projects/model';
import type { AiRunOutput, PrismRater, PrismRaterScores, CriterionScore } from '@/modules/projects/model';
import { AI_RUN_OUTPUT_SECTION_LABELS, parseAiRunOutput, type AiRunOutputSection } from '@/modules/prism/model/ai-run-output';
import type { PsModelConfig } from '@/modules/prism/model/ps-model';
import { latestPrompt } from '@/modules/prism/model/prompt-records';
import type { PrismPromptRecord } from '@/modules/projects/model';
import { formatDate } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Canonical ordered list of all 20 sub-factor IDs. */
const ALL_SUB_FACTOR_IDS: readonly string[] = PRISM_CRITERIA.flatMap((c) =>
  c.subFactors.map((sf) => sf.id),
);

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface AddAiRaterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  evaluationId: string;
}

// ---------------------------------------------------------------------------
// Parse status types
// ---------------------------------------------------------------------------

type ParseStatus =
  | { kind: 'idle' }
  | { kind: 'parsing' }
  | {
      kind: 'success';
      scores: Record<string, number>;
      count: number;
      /** The AI-PRISM sections kept (P-04), and those dropped or ignored. */
      output: AiRunOutput;
      dropped: AiRunOutputSection[];
      ignored: string[];
    }
  | { kind: 'error'; message: string };

// ---------------------------------------------------------------------------
// Helper: build CriterionScores array from a flat scores map
// ---------------------------------------------------------------------------

function buildCriterionScores(scores: Record<string, number>): CriterionScore[] {
  return PRISM_CRITERIA.map((criterion) => ({
    criterionId: criterion.id,
    subFactorScores: criterion.subFactors.flatMap((sf) => {
      const score = scores[sf.id];
      return score === undefined ? [] : [{ subFactorId: sf.id, score }];
    }),
  })).filter((cs) => cs.subFactorScores.length > 0);
}

// ---------------------------------------------------------------------------
// Helper: compute live Ps from a flat scores map + psModel
// ---------------------------------------------------------------------------

const PREVIEW_RATER_ID = '__ai-rater-preview__';

function computeLivePs(scores: Record<string, number>, psModel: PsModelConfig): number | null {
  // The run's own Ps, null until 7 of 7: calculateAllPrism reads human raters only, so it gives an
  // AI run no score.
  return raterResult(
    { id: PREVIEW_RATER_ID, name: 'preview', type: 'ai-generated' },
    [{ raterId: PREVIEW_RATER_ID, criterionScores: buildCriterionScores(scores) }],
    psModel,
  ).ps;
}

const NO_PROMPT = 'none';

const TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

/** "Copied Dec 11, 2026, 10:00 AM · prism-score/5" */
function promptLabel(prompt: PrismPromptRecord): string {
  return `Copied ${formatDate(prompt.copiedAt)}, ${TIME.format(new Date(prompt.copiedAt))} · ${prompt.version}`;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

/** Mount only while open: closing unmounts it, which resets the draft. */
export function AddAiRaterModal({
  open,
  onOpenChange,
  projectId,
  evaluationId,
}: AddAiRaterModalProps) {
  const { prismProjects, portfolioSettings, addPrismRaterWithScores } = useStore(
    useShallow((s) => ({
      prismProjects: s.prismProjects,
      portfolioSettings: s.portfolioSettings,
      addPrismRaterWithScores: s.addPrismRaterWithScores,
    })),
  );
  // Opened from a plain button: Radix would return focus to <body> when it closes (B-10).
  const opener = useRef<HTMLElement | null>(null);

  const evaluation = useMemo(
    () => prismProjects.find((p) => p.id === projectId)?.prismEvaluations.find((e) => e.id === evaluationId),
    [prismProjects, projectId, evaluationId],
  );
  const raters = evaluation?.raters ?? [];
  // The prompt this run answers (P-05): the newest copy for a paste, none for manual entry,
  // until the user picks one.
  const prompts = (evaluation?.prompts ?? []).toSorted((a, b) => b.copiedAt.localeCompare(a.copiedAt));
  const [promptChoice, setPromptChoice] = useState<string | null>(null);

  // The model is required: the AI jury gives each model one vote.
  const [model, setModel] = useState('');
  const modelName = model.trim();
  const defaultName = modelName
    ? `${modelName} run ${raters.filter((r) => r.model?.toLowerCase() === modelName.toLowerCase()).length + 1}`
    : '';
  const [raterName, setRaterName] = useState('');

  const [activeTab, setActiveTab] = useState<'paste' | 'manual'>('paste');
  const pasteDefault = activeTab === 'paste' && evaluation ? latestPrompt(evaluation)?.id : undefined;
  const promptId = promptChoice ?? pasteDefault ?? NO_PROMPT;

  // --- Tab 1: Paste JSON state ---
  const [jsonText, setJsonText] = useState('');
  const [parseStatus, setParseStatus] = useState<ParseStatus>({ kind: 'idle' });
  const parseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- Tab 2: Manual entry state ---
  const [manualScores, setManualScores] = useState<Record<string, number>>({});
  const [openAccordions, setOpenAccordions] = useState<string[]>([PRISM_CRITERIA[0]!.id]);

  const activeScores: Record<string, number> = useMemo(() => {
    if (activeTab === 'paste' && parseStatus.kind === 'success') {
      return parseStatus.scores;
    }
    if (activeTab === 'manual') {
      return manualScores;
    }
    return {};
  }, [activeTab, parseStatus, manualScores]);

  const livePs = useMemo(
    () => computeLivePs(activeScores, portfolioSettings.psModel),
    [activeScores, portfolioSettings.psModel],
  );

  // Parse JSON with debounce
  const handleJsonChange = useCallback((value: string) => {
    setJsonText(value);
    if (parseTimerRef.current) clearTimeout(parseTimerRef.current);
    if (!value.trim()) {
      setParseStatus({ kind: 'idle' });
      return;
    }
    setParseStatus({ kind: 'parsing' });
    parseTimerRef.current = setTimeout(() => {
      parseAiJson(value, setParseStatus);
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (parseTimerRef.current) clearTimeout(parseTimerRef.current);
    };
  }, []);

  const canSave = useMemo(() => {
    if (modelName === '') return false;
    if (activeTab === 'paste') return parseStatus.kind === 'success';
    return Object.keys(manualScores).length > 0;
  }, [modelName, activeTab, parseStatus, manualScores]);

  const handleSave = useCallback(() => {
    const scoresToSave =
      activeTab === 'paste' && parseStatus.kind === 'success'
        ? parseStatus.scores
        : manualScores;

    const raterId = `ai-rater-${Date.now()}`;
    const now = new Date().toISOString();
    const answered = evaluation?.prompts?.find((p) => p.id === promptId);
    const rater: PrismRater = {
      id: raterId,
      name: raterName.trim() || defaultName,
      type: 'ai-generated',
      model: modelName,
      scoredAt: now,
      // The audit record: what this run answered and what it said, read-only once saved (P-05).
      aiRun: {
        source: activeTab,
        promptId: answered?.id ?? null,
        promptVersion: answered?.version ?? null,
        pastedAt: now,
        ...(activeTab === 'paste' ? { rawOutput: jsonText } : {}),
        ...(activeTab === 'paste' && parseStatus.kind === 'success' && Object.keys(parseStatus.output).length > 0
          ? { output: parseStatus.output }
          : {}),
      },
    };
    const raterScores: PrismRaterScores = {
      raterId,
      criterionScores: buildCriterionScores(scoresToSave),
    };

    addPrismRaterWithScores(projectId, evaluationId, rater, raterScores);
    onOpenChange(false);
  }, [
    activeTab,
    parseStatus,
    manualScores,
    raterName,
    defaultName,
    modelName,
    evaluation,
    promptId,
    jsonText,
    projectId,
    evaluationId,
    addPrismRaterWithScores,
    onOpenChange,
  ]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[90vh] w-full max-w-2xl flex-col gap-0 overflow-hidden p-0"
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          if (!opener.current?.isConnected) return;
          event.preventDefault();
          opener.current.focus();
        }}
      >
        <DialogHeader className="border-b px-6 py-4">
          <div className="flex items-center justify-between gap-4 pr-6">
            <DialogTitle className="text-lg font-semibold">Add AI Rater</DialogTitle>
            {livePs !== null && (
              <Badge
                variant="secondary"
                className="shrink-0 bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
              >
                {PS_PRISM_LABEL} {formatPs(livePs)}
              </Badge>
            )}
          </div>
          {livePs !== null && <p className="text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>}

          <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
            <Label htmlFor="ai-rater-model" className="text-sm font-medium">
              Model
            </Label>
            <Input
              id="ai-rater-model"
              list="ai-rater-models"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="h-8 text-sm"
              maxLength={AI_MODEL_NAME_MAX}
              required
              aria-required="true"
            />
            <datalist id="ai-rater-models">
              {CORE_STUDY_MODELS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <Label htmlFor="ai-rater-name" className="text-sm font-medium">
              Rater name
            </Label>
            <Input
              id="ai-rater-name"
              value={raterName}
              onChange={(e) => setRaterName(e.target.value)}
              className="h-8 text-sm"
              placeholder={defaultName}
            />
            <Label htmlFor="ai-rater-prompt" className="text-sm font-medium">
              Answers prompt
            </Label>
            <Select value={promptId} onValueChange={setPromptChoice}>
              <SelectTrigger id="ai-rater-prompt" className="h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {prompts.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {promptLabel(p)}
                  </SelectItem>
                ))}
                <SelectItem value={NO_PROMPT}>No prompt</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as 'paste' | 'manual')}
          >
            <TabsList aria-label="Entry method" className="mb-4 w-full">
              <TabsTrigger value="paste" className="flex-1">
                Paste JSON
              </TabsTrigger>
              <TabsTrigger value="manual" className="flex-1">
                Manual Entry
              </TabsTrigger>
            </TabsList>

            <TabsContent value="paste" className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ai-json-paste">Paste AI JSON response</Label>
                <Textarea
                  id="ai-json-paste"
                  // The stored copy keeps at most AI_RUN_PASTE_MAX characters (P-05).
                  maxLength={AI_RUN_PASTE_MAX}
                  value={jsonText}
                  onChange={(e) => handleJsonChange(e.target.value)}
                  placeholder={'{"scores": {"PA1": 8, "PA2": 7, ...}, "reasoning": {...}}'}
                  className="min-h-[160px] font-mono text-xs"
                  aria-describedby="ai-json-status"
                />
              </div>

              <ParseStatusDisplay status={parseStatus} />
            </TabsContent>

            <TabsContent value="manual" className="space-y-3">
              {PRISM_CRITERIA.map((criterion) => (
                <ManualCriterionAccordion
                  key={criterion.id}
                  criterion={criterion}
                  scores={manualScores}
                  isOpen={openAccordions.includes(criterion.id)}
                  onToggle={(id) =>
                    setOpenAccordions((prev) =>
                      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                    )
                  }
                  onScoreChange={(sfId, score) =>
                    setManualScores((prev) => ({ ...prev, [sfId]: score }))
                  }
                />
              ))}
            </TabsContent>
          </Tabs>
        </div>

        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!canSave}>
            Add AI Rater
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// ParseStatusDisplay
// ---------------------------------------------------------------------------

function ParseStatusDisplay({ status }: { status: ParseStatus }) {
  if (status.kind === 'idle') return null;

  if (status.kind === 'parsing') {
    return (
      <div
        id="ai-json-status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
        aria-live="polite"
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Parsing...
      </div>
    );
  }

  if (status.kind === 'error') {
    return (
      <div
        id="ai-json-status"
        role="alert"
        aria-live="polite"
        className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800/40 dark:bg-red-900/20 dark:text-red-300"
      >
        <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{status.message}</span>
      </div>
    );
  }

  return (
    <div id="ai-json-status" className="space-y-3" aria-live="polite">
      <div className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-400">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        {status.count}/{ALL_SUB_FACTOR_IDS.length} scores parsed
      </div>
      {Object.keys(status.output).length > 0 && (
        <p className="text-sm">
          Also kept: {AiRunOutputSchema.keyof().options.filter((s) => s in status.output).map((s) => AI_RUN_OUTPUT_SECTION_LABELS[s]).join(', ')}
        </p>
      )}
      {status.dropped.length > 0 && (
        <p className="flex items-center gap-2 text-sm">
          <AlertTriangle role="img" aria-label="Warning" className="h-4 w-4 shrink-0 text-[var(--viz-warning)]" />
          Not kept, not in the expected form: {status.dropped.map((s) => AI_RUN_OUTPUT_SECTION_LABELS[s]).join(', ')}
        </p>
      )}
      {status.ignored.length > 0 && (
        <p className="text-sm">Ignored: {status.ignored.join(', ')}</p>
      )}
      <ScorePreviewTable scores={status.scores} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// ScorePreviewTable — compact grid showing parsed scores by criterion
// ---------------------------------------------------------------------------

const SCORE_COLUMNS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function ScorePreviewTable({ scores }: { scores: Record<string, number> }) {
  return (
    <div className="overflow-hidden rounded-md border text-xs">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-3 py-2 text-left font-semibold">Criterion</th>
            {SCORE_COLUMNS.map((n) => (
              <th key={n} className="w-7 px-1 py-2 text-center font-normal text-muted-foreground">
                {n}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PRISM_CRITERIA.map((criterion) =>
            criterion.subFactors.map((sf, sfIdx) => {
              const val = scores[sf.id];
              return (
                <tr
                  key={sf.id}
                  className={cn(
                    'border-b last:border-b-0',
                    sfIdx === 0 && 'border-t-2 border-t-border/40',
                  )}
                >
                  <td className="px-3 py-1.5 font-medium">
                    <span className="text-muted-foreground">{sf.id}</span>
                    <span className="ml-1 hidden sm:inline">{sf.name}</span>
                  </td>
                  {SCORE_COLUMNS.map((n) => (
                    <td key={n} className="px-1 py-1.5 text-center">
                      {val === n ? (
                        <span
                          aria-label={`Selected score ${n}`}
                          className="inline-flex h-4 w-4 items-center justify-center rounded bg-navy-800 text-[10px] font-bold leading-none text-white ring-1 ring-white/40"
                        >
                          {n}
                        </span>
                      ) : (
                        <span aria-hidden className="text-muted-foreground/30">·</span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            }),
          )}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ManualCriterionAccordion
// ---------------------------------------------------------------------------

interface ManualCriterionAccordionProps {
  criterion: CriterionDefinition;
  scores: Record<string, number>;
  isOpen: boolean;
  onToggle: (id: string) => void;
  onScoreChange: (subFactorId: string, score: number) => void;
}

function ManualCriterionAccordion({
  criterion,
  scores,
  isOpen,
  onToggle,
  onScoreChange,
}: ManualCriterionAccordionProps) {
  const scoredCount = criterion.subFactors.filter((sf) => scores[sf.id] !== undefined).length;

  return (
    <div className="overflow-hidden rounded-lg border border-border/60 shadow-sm">
      <button
        type="button"
        onClick={() => onToggle(criterion.id)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/30"
        aria-expanded={isOpen}
      >
        <div>
          <p className="font-semibold">{criterion.name}</p>
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
            Weight {(criterion.weight * 10).toFixed(0)}%
          </p>
        </div>
        <div className="flex items-center gap-2">
          {scoredCount > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              {scoredCount}/{criterion.subFactors.length}
            </span>
          )}
          <ChevronDown
            className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </div>
      </button>

      {isOpen && (
        <div className="space-y-3 border-t px-4 py-3">
          {criterion.subFactors.map((sf) => (
            <div key={sf.id} className="space-y-2 rounded-lg border p-3">
              <div className="flex items-start gap-1.5">
                <p className="text-sm font-medium">{sf.name}</p>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {sf.id}
                </span>
              </div>
              <ScoreButtonGroup
                value={scores[sf.id] ?? null}
                onChange={(score) => onScoreChange(sf.id, score)}
                label={`${sf.name} score`}
              />
              <ScoreAnchors low={sf.lowGuidance} high={sf.highGuidance} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// parseAiJson — validates JSON, checks sub-factor IDs, sets parse status
// ---------------------------------------------------------------------------

const SUB_FACTOR_NAMES = new Map(PRISM_CRITERIA.flatMap((c) => c.subFactors.map((sf) => [sf.id, sf.name] as const)));

/**
 * The pasted JSON's first problem in plain words, not Zod's (B-23): which score is out of range,
 * and how many sub-factor scores are still missing.
 */
function schemaErrorMessage(issues: readonly { path: readonly PropertyKey[] }[], parsed: unknown): string {
  const [where, id] = issues[0]?.path ?? [];
  const scores = typeof parsed === 'object' && parsed !== null && 'scores' in parsed ? parsed.scores : undefined;
  if (where !== 'scores' || typeof scores !== 'object' || scores === null) {
    return 'Expected a JSON object with a "scores" object of sub-factor scores, e.g. {"scores": {"PA1": 8, ...}}.';
  }
  const given = Object.keys(scores).filter((key) => SUB_FACTOR_NAMES.has(key)).length;
  const missing = ALL_SUB_FACTOR_IDS.length - given;
  const name = typeof id === 'string' ? SUB_FACTOR_NAMES.get(id) : undefined;
  const score = typeof id === 'string' ? `${id}${name ? ` (${name})` : ''}: the score must be a number from 0 to 10.` : 'Each score must be a number from 0 to 10.';
  return missing > 0 ? `${score} ${missing} of ${ALL_SUB_FACTOR_IDS.length} scores are missing.` : score;
}

function parseAiJson(
  text: string,
  setStatus: (s: ParseStatus) => void,
): void {
  // Detect plain text (no JSON structure)
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    setStatus({
      kind: 'error',
      message:
        'Plain text detected — paste the full JSON object with a "scores" key, e.g. {"scores": {"PA1": 8, ...}}',
    });
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    setStatus({
      kind: 'error',
      message:
        text.length >= AI_RUN_PASTE_MAX
          ? `Cut off at ${AI_RUN_PASTE_MAX.toLocaleString('en-US')} characters: ask the model for a shorter answer.`
          : 'Invalid JSON — check for missing commas, unquoted keys, or trailing commas.',
    });
    return;
  }

  const result = AiScoresJsonSchema.safeParse(parsed);
  if (!result.success) {
    setStatus({ kind: 'error', message: schemaErrorMessage(result.error.issues, parsed) });
    return;
  }

  const { scores } = result.data;

  // Validate sub-factor IDs
  const parsedIds = Object.keys(scores);
  const expectedSet = new Set(ALL_SUB_FACTOR_IDS);

  const extra = parsedIds.filter((id) => !expectedSet.has(id));

  if (parsedIds.length === 0) {
    setStatus({ kind: 'error', message: 'No scores: the "scores" object is empty.' });
    return;
  }

  if (extra.length > 0) {
    setStatus({
      kind: 'error',
      message: `Unrecognized sub-factor IDs: ${extra.join(', ')}. Expected only PRISM sub-factor IDs (PA1-PA3, MA1-MA3, LMS1-LMS3, LTS1-LTS3, CNL1-CNL3, TF1-TF3, EF1-EF2).`,
    });
    return;
  }

  // Partial scores are allowed: the count shows the gap.
  setStatus({
    kind: 'success',
    scores,
    count: parsedIds.length,
    ...parseAiRunOutput(result.data),
  });
}
