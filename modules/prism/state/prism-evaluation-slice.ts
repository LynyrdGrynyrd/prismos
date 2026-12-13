/**
 * PrismOS PRISM Evaluation Slice — evaluation sessions keyed by project ID.
 *
 * Manages PrismEvaluationModel records stored directly on PrismProject.prismEvaluations.
 * This slice does NOT maintain a separate evaluations map; every action edits the
 * project through `updateProject` (prism-project-write.ts), which saves it.
 *
 * Auto-recalculation: any action that changes raters or scores recomputes the
 * evaluation with calculateAllPrism() in `updateEvaluation`, so results are never stale.
 *
 * Architecture rule: all math is delegated to calculateAllPrism() — no inline formulas here.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */

import type { StateCreator, StoreApi } from 'zustand';
import { calculateAllPrism } from '@/modules/prism/model/prism-calculator';
import { applyPrismRaterScoreUpdates, type PrismRaterScoreUpdate } from '@/modules/prism/model/prism-score-updates';
import { withCopiedPrompt } from '@/modules/prism/model/prompt-records';
import { PRISM_PROMPT_VERSION } from '@/modules/prism/model/prompt-generator';
import { PRISM_CRITERIA_VERSION, PrismPromptRecordSchema, PrismRaterSchema, Stage1FindingSchema, isScored, type PrismEvaluationModel, type PrismRater, type PrismRaterScores, type Stage1Finding, type Stage1StepId } from '@/modules/projects/model';
import type { AppStore } from '@/composition/store/index';
import { updateProject } from '@/modules/projects/state';

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismEvaluationSlice {
  /**
   * Create a new named PRISM evaluation session for a project.
   * The evaluation is appended to the project's `prismEvaluations` array.
   * Calculations are initialised immediately (empty scores → all zeros).
   */
  createEvaluation: (projectId: string, evaluation: PrismEvaluationModel) => void;

  /**
   * Delete a PRISM evaluation by ID from a project's evaluations array.
   */
  deleteEvaluation: (projectId: string, evaluationId: string) => void;

  /**
   * Add a rater to a PrismOS evaluation session.
   * Triggers recalculation with the current scores (rater has no scores yet → no change to totals).
   *
   * Note: named `addPrismRater` to avoid conflict with the legacy PrismSlice `addRater` action.
   */
  addPrismRater: (projectId: string, evaluationId: string, rater: PrismRater) => void;

  /**
   * Add a rater together with their full score set in one evaluation write.
   * Recalculates once and persists the project once for the combined action.
   */
  addPrismRaterWithScores: (
    projectId: string,
    evaluationId: string,
    rater: PrismRater,
    raterScores: PrismRaterScores,
  ) => void;

  /**
   * Remove a rater and their score record from a PrismOS evaluation session.
   * Triggers recalculation — removing a rater changes group stats and potentially totalScore.
   */
  removePrismRater: (projectId: string, evaluationId: string, raterId: string) => void;

  /**
   * Record the model of an AI run saved before runs named one (P-03), so it can vote in
   * the AI jury. Human raters have no model; a blank model is refused.
   */
  setPrismRaterModel: (projectId: string, evaluationId: string, raterId: string, model: string) => void;

  /**
   * Keep a copied scoring prompt on the evaluation, with the prompt version, so a run can show exactly
   * what it answered (P-05). A new copy replaces the one unanswered prompt; answered prompts stay.
   * Returns false, keeping nothing, for a prompt over the stored cap: saving it would make the
   * project fail its parse on the next load.
   */
  recordPrismPrompt: (projectId: string, evaluationId: string, text: string) => boolean;
  /** Save one Stage 1 step's finding on the evaluation (P-06); false when nothing was saved: a text over its cap, or no such evaluation. */
  saveStage1Finding: (projectId: string, evaluationId: string, stepId: Stage1StepId, finding: Stage1Finding) => boolean;

  /**
   * Set or overwrite the full score set for a rater in an evaluation session.
   * Triggers recalculation.
   */
  setRaterScores: (
    projectId: string,
    evaluationId: string,
    raterScores: PrismRaterScores,
  ) => void;

  /**
   * Update a single sub-factor score for a specific rater.
   * Triggers recalculation — this is the hot path for the scoring UI.
   *
   * Note: named `updatePrismRaterScore` to avoid conflict with the legacy PrismSlice `updateRaterScore`.
   *
   * @param projectId     - Project containing the evaluation.
   * @param evaluationId  - Evaluation session ID.
   * @param raterId       - Rater whose score is being updated.
   * @param criterionId   - Parent criterion of the sub-factor.
   * @param subFactorId   - Sub-factor being scored.
   * @param score         - New score (0-10, discrete; enforced by UI layer).
   */
  updatePrismRaterScore: (
    projectId: string,
    evaluationId: string,
    raterId: string,
    criterionId: string,
    subFactorId: string,
    score: number,
  ) => void;

  /**
   * Update multiple sub-factor scores for the same rater in one evaluation write.
   * Recalculates once and persists the project once for the batch.
   */
  updatePrismRaterScoresBatch: (
    projectId: string,
    evaluationId: string,
    raterId: string,
    updates: PrismRaterScoreUpdate[],
  ) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismEvaluationSlice: StateCreator<AppStore, [], [], PrismEvaluationSlice> = (set) => ({

  createEvaluation: (projectId, evaluation) =>
    updateProject(set, projectId, (project, state) => {
      // Compute initial calculations (will be all-zero until raters score)
      project.prismEvaluations.push({
        ...evaluation,
        calculations: calculateAllPrism(evaluation, state.portfolioSettings.psModel),
      });
    }),

  deleteEvaluation: (projectId, evaluationId) =>
    updateProject(set, projectId, (project) => {
      const index = project.prismEvaluations.findIndex((e) => e.id === evaluationId);
      if (index === -1) {
        console.warn(`[prism-evaluation-slice] deleteEvaluation: evaluation ${evaluationId} not found`);
        return;
      }
      project.prismEvaluations.splice(index, 1);
    }),

  addPrismRater: (projectId, evaluationId, rater) =>
    updateEvaluation(set, projectId, evaluationId, (evaluation) => {
      // Prevent duplicate rater IDs
      if (evaluation.raters.some((r) => r.id === rater.id)) {
        console.warn(`[prism-evaluation-slice] addRater: rater ${rater.id} already exists`);
        return false;
      }
      evaluation.raters.push(rater);
      return true;
    }),

  addPrismRaterWithScores: (projectId, evaluationId, rater, raterScores) =>
    updateEvaluation(set, projectId, evaluationId, (evaluation) => {
      if (raterScores.raterId !== rater.id) {
        console.error(
          `[prism-evaluation-slice] addPrismRaterWithScores: score record ${raterScores.raterId} does not match rater ${rater.id}`,
        );
        return false;
      }
      if (evaluation.raters.some((candidate) => candidate.id === rater.id)) {
        console.warn(`[prism-evaluation-slice] addRater: rater ${rater.id} already exists`);
        return false;
      }
      evaluation.raters.push(rater);
      upsertRaterScores(evaluation, raterScores);
      return true;
    }),

  removePrismRater: (projectId, evaluationId, raterId) =>
    updateEvaluation(set, projectId, evaluationId, (evaluation) => {
      evaluation.raters = evaluation.raters.filter((r) => r.id !== raterId);
      evaluation.raterScores = evaluation.raterScores.filter((rs) => rs.raterId !== raterId);
    }),

  setPrismRaterModel: (projectId, evaluationId, raterId, model) =>
    updateEvaluation(set, projectId, evaluationId, (evaluation) => {
      const rater = evaluation.raters.find((r) => r.id === raterId);
      const parsed = PrismRaterSchema.shape.model.safeParse(model);
      if (rater?.type !== 'ai-generated' || parsed.data === undefined) {
        console.warn(`[prism-evaluation-slice] setPrismRaterModel: no AI run ${raterId}, or a model that is blank or over 80 characters`);
        return false;
      }
      rater.model = parsed.data;
      return true;
    }),

  recordPrismPrompt: (projectId, evaluationId, text) => {
    const record = PrismPromptRecordSchema.safeParse({
      id: `prompt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind: 'prism-score',
      version: PRISM_PROMPT_VERSION,
      text,
      copiedAt: new Date().toISOString(),
    });
    if (!record.success) return false;
    updateEvaluation(set, projectId, evaluationId, (evaluation) => {
      evaluation.prompts = withCopiedPrompt(evaluation, record.data);
    });
    return true;
  },

  saveStage1Finding: (projectId, evaluationId, stepId, finding) => {
    const parsed = Stage1FindingSchema.safeParse(finding);
    if (!parsed.success) return false;
    // Research is not a score: no recalculation, and the evaluation keeps its date.
    let saved = false;
    updateProject(set, projectId, (project) => {
      const evaluation = project.prismEvaluations.find((candidate) => candidate.id === evaluationId);
      if (!evaluation) return;
      evaluation.stage1 = { ...evaluation.stage1, [stepId]: parsed.data };
      saved = true;
    });
    return saved;
  },

  setRaterScores: (projectId, evaluationId, raterScores) =>
    updateEvaluation(set, projectId, evaluationId, (evaluation) => {
      upsertRaterScores(evaluation, raterScores);
    }),

  updatePrismRaterScore: (projectId, evaluationId, raterId, criterionId, subFactorId, score) =>
    updateEvaluation(set, projectId, evaluationId, (evaluation) => {
      applyPrismRaterScoreUpdates(evaluation, raterId, [{ criterionId, subFactorId, score }]);
    }),

  updatePrismRaterScoresBatch: (projectId, evaluationId, raterId, updates) => {
    if (updates.length === 0) return;
    updateEvaluation(set, projectId, evaluationId, (evaluation) => {
      applyPrismRaterScoreUpdates(evaluation, raterId, updates);
    });
  },
});

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Edit one evaluation on a project, then recompute its PRISM results and stamp it.
 * `edit` returns false to cancel, and then nothing changes or is saved. An evaluation that gets its
 * first scores here is scored on today's sub-factor wording, so it takes `PRISM_CRITERIA_VERSION`.
 */
function updateEvaluation(
  set: StoreApi<AppStore>['setState'],
  projectId: string,
  evaluationId: string,
  // Return false to leave the evaluation as it was: no recalculation, no new timestamp.
  edit: (evaluation: PrismEvaluationModel) => boolean | void,
): void {
  updateProject(set, projectId, (project, state) => {
    const evaluation = project.prismEvaluations.find((e) => e.id === evaluationId);
    if (!evaluation) {
      console.error(`[prism-evaluation-slice] Evaluation ${evaluationId} not found on project ${projectId}`);
      return;
    }
    const wasScored = isScored(evaluation);
    if (edit(evaluation) === false) return;
    if (!wasScored && isScored(evaluation)) evaluation.criteriaVersion = PRISM_CRITERIA_VERSION;
    evaluation.calculations = calculateAllPrism(evaluation, state.portfolioSettings.psModel);
    evaluation.updatedAt = new Date().toISOString();
  });
}

function upsertRaterScores(
  evaluation: PrismEvaluationModel,
  raterScores: PrismRaterScores,
): void {
  const idx = evaluation.raterScores.findIndex((record) => record.raterId === raterScores.raterId);
  if (idx === -1) {
    evaluation.raterScores.push(raterScores);
    return;
  }

  evaluation.raterScores[idx] = raterScores;
}
