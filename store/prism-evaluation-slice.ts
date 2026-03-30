/**
 * PrismOS PRISM Evaluation Slice — evaluation sessions keyed by project ID.
 *
 * Manages PrismEvaluationModel records stored directly on PrismProject.prismEvaluations.
 * This slice does NOT maintain a separate evaluations map; instead it writes through to
 * the `prismProjects` state array and persists via the repo abstraction.
 *
 * Auto-recalculation: any action that mutates raters or scores calls calculateAllPrism()
 * from lib/prism-calculator.ts immediately — calculations are never stale in-memory.
 *
 * Architecture rule: all math is delegated to calculateAllPrism() — no inline formulas here.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { calculateAllPrism } from '@/lib/prism-calculator';
import type { PrismEvaluationModel, PrismRater, PrismRaterScores } from '@/types/prism-evaluation';
import type { AppStore } from './index';
import { saveProjectsToStorage } from './prism-storage';
import { tryGetDAL } from './dal-provider';

function dalWriteError(err: unknown): void {
  console.error('DAL write failed:', err);
  toast.error('Save failed — your changes may not persist.');
}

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
   * Remove a rater and their score record from a PrismOS evaluation session.
   * Triggers recalculation — removing a rater changes group stats and potentially totalScore.
   */
  removePrismRater: (projectId: string, evaluationId: string, raterId: string) => void;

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
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismEvaluationSlice: StateCreator<AppStore, [], [], PrismEvaluationSlice> = (set) => ({

  createEvaluation: (projectId, evaluation) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) {
          console.error(`[prism-evaluation-slice] createEvaluation: project ${projectId} not found`);
          return;
        }

        // Compute initial calculations (will be all-zero until raters score)
        const psModel = state.portfolioSettings.psModel;
        const initialised: PrismEvaluationModel = {
          ...evaluation,
          calculations: calculateAllPrism(evaluation, psModel),
        };

        project.prismEvaluations.push(initialised);
        touchAndPersistProject(state, projectId);
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  deleteEvaluation: (projectId, evaluationId) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) return;

        const before = project.prismEvaluations.length;
        project.prismEvaluations = project.prismEvaluations.filter((e) => e.id !== evaluationId);

        if (project.prismEvaluations.length === before) {
          console.warn(`[prism-evaluation-slice] deleteEvaluation: evaluation ${evaluationId} not found`);
        }

        touchAndPersistProject(state, projectId);
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  addPrismRater: (projectId, evaluationId, rater) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const evaluation = findEvaluation(state, projectId, evaluationId);
        if (!evaluation) return;

        // Prevent duplicate rater IDs
        if (evaluation.raters.some((r) => r.id === rater.id)) {
          console.warn(`[prism-evaluation-slice] addRater: rater ${rater.id} already exists`);
          return;
        }

        evaluation.raters.push(rater);
        evaluation.calculations = calculateAllPrism(evaluation, state.portfolioSettings.psModel);
        evaluation.updatedAt = new Date().toISOString();

        touchAndPersistProject(state, projectId);
        updated = state.prismProjects.find((p) => p.id === projectId);
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  removePrismRater: (projectId, evaluationId, raterId) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const evaluation = findEvaluation(state, projectId, evaluationId);
        if (!evaluation) return;

        evaluation.raters = evaluation.raters.filter((r) => r.id !== raterId);
        evaluation.raterScores = evaluation.raterScores.filter((rs) => rs.raterId !== raterId);
        evaluation.calculations = calculateAllPrism(evaluation, state.portfolioSettings.psModel);
        evaluation.updatedAt = new Date().toISOString();

        touchAndPersistProject(state, projectId);
        updated = state.prismProjects.find((p) => p.id === projectId);
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  setRaterScores: (projectId, evaluationId, raterScores) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const evaluation = findEvaluation(state, projectId, evaluationId);
        if (!evaluation) return;

        const idx = evaluation.raterScores.findIndex((rs) => rs.raterId === raterScores.raterId);
        if (idx === -1) {
          evaluation.raterScores.push(raterScores);
        } else {
          evaluation.raterScores[idx] = raterScores;
        }

        evaluation.calculations = calculateAllPrism(evaluation, state.portfolioSettings.psModel);
        evaluation.updatedAt = new Date().toISOString();

        touchAndPersistProject(state, projectId);
        updated = state.prismProjects.find((p) => p.id === projectId);
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  updatePrismRaterScore: (projectId, evaluationId, raterId, criterionId, subFactorId, score) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const evaluation = findEvaluation(state, projectId, evaluationId);
        if (!evaluation) return;

        // Locate or create the rater score record
        let raterScoreRecord = evaluation.raterScores.find((rs) => rs.raterId === raterId);
        if (!raterScoreRecord) {
          raterScoreRecord = { raterId, criterionScores: [] };
          evaluation.raterScores.push(raterScoreRecord);
        }

        // Locate or create the criterion score record
        let criterionScoreRecord = raterScoreRecord.criterionScores.find(
          (cs) => cs.criterionId === criterionId,
        );
        if (!criterionScoreRecord) {
          criterionScoreRecord = { criterionId, subFactorScores: [] };
          raterScoreRecord.criterionScores.push(criterionScoreRecord);
        }

        // Locate or create the sub-factor score record
        const sfIdx = criterionScoreRecord.subFactorScores.findIndex(
          (sf) => sf.subFactorId === subFactorId,
        );
        if (sfIdx === -1) {
          criterionScoreRecord.subFactorScores.push({ subFactorId, score });
        } else {
          criterionScoreRecord.subFactorScores[sfIdx].score = score;
        }

        // Recalculate all derived values
        evaluation.calculations = calculateAllPrism(evaluation, state.portfolioSettings.psModel);
        evaluation.updatedAt = new Date().toISOString();

        touchAndPersistProject(state, projectId);
        updated = state.prismProjects.find((p) => p.id === projectId);
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },
});

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Locate a PrismEvaluationModel within prismProjects state.
 * Returns undefined (with a console.error) if not found.
 */
function findEvaluation(
  state: AppStore,
  projectId: string,
  evaluationId: string,
): PrismEvaluationModel | undefined {
  const project = state.prismProjects.find((p) => p.id === projectId);
  if (!project) {
    console.error(`[prism-evaluation-slice] Project ${projectId} not found`);
    return undefined;
  }

  const evaluation = project.prismEvaluations.find((e) => e.id === evaluationId);
  if (!evaluation) {
    console.error(`[prism-evaluation-slice] Evaluation ${evaluationId} not found on project ${projectId}`);
    return undefined;
  }

  return evaluation;
}

/** Update `project.updatedAt` after evaluation mutations and persist to storage. */
function touchAndPersistProject(state: AppStore, projectId: string): void {
  const project = state.prismProjects.find((p) => p.id === projectId);
  if (project) {
    project.updatedAt = new Date().toISOString();
  }
}
