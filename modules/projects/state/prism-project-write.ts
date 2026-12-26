import { current, produce, type Draft } from 'immer';
import { toast } from 'sonner';
import type { StoreApi } from 'zustand';
import { settleProject } from '@/modules/projects/model/project-lifecycle';
import { editRefusal } from '@/modules/projects/model/project-edit';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { AppStore } from '@/composition/store/index';
import type { DataAccessLayer } from '@/composition/data/dal';
import { DalHttpError, StorageClearedError, tryGetDAL } from '@/composition/store/dal-provider';
import { reportRefusedSave, savesInFlight, trackSave } from '@/composition/store/shared-records';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { mergeEdits } from '@/shared/lib/patch';

/** A team's edits wait this long, so a run of them is one request. */
const TEAM_SAVE_DELAY_MS = 750;

let flushListenersRegistered = false;

const pendingProjectUpdates = new Map<string, PrismProject>();
let dalWriteTimer: ReturnType<typeof setTimeout> | null = null;

/** Each project as the DAL last stored it: a refused save puts it back. */
const storedProjects = new Map<string, PrismProject>();
let putBackInStore: ((id: string, stored: PrismProject | undefined) => void) | null = null;

/** Note projects as the DAL stores them; the projects slice calls it after each load. */
export function rememberStoredProjects(projects: readonly PrismProject[]): void {
  storedProjects.clear();
  for (const project of projects) storedProjects.set(project.id, project);
}

/** How a refused save puts a stored copy back in the store, or drops a project that is not stored; the projects slice sets it. */
export function onRefusedSave(putBack: (id: string, stored: PrismProject | undefined) => void): void {
  putBackInStore = putBack;
}

/** Drops the edits queued for a project and shows its stored copy again. Returns that copy. */
export function undoProjectEdits(projectId: string): PrismProject | undefined {
  pendingProjectUpdates.delete(projectId);
  const stored = storedProjects.get(projectId);
  if (stored) putBackInStore?.(projectId, stored);
  return stored;
}

/** A refused save, as a card that saves its own text as it is typed hears of it. */
export interface RefusedProjectSave {
  /** The project as last stored, which the refused edits were made on. */
  before: PrismProject;
  /** On a 409, the version someone else saved. */
  theirs?: PrismProject;
  /** The DAL's status: the server's, or the localStorage adapter's 409. */
  status?: number;
  /** What the DAL threw, for `refusalText`. */
  error: unknown;
  /** The store still shows the change: the browser's saved data is gone, and this page's copy is all there is. */
  stillShown?: true;
}

/** Given a refused save, the project fields whose text the card keeps and saves again itself, or null. */
type TextKeeper = (refused: RefusedProjectSave) => keyof PrismProject | readonly (keyof PrismProject)[] | null;

const textKeepers = new Map<string, Set<TextKeeper>>();

/** Tells a card when a save of its project is refused (modules/prism/ui/use-autosave.ts). Returns how to stop. */
export function onProjectSaveRefused(projectId: string, keeper: TextKeeper): () => void {
  const keepers = textKeepers.get(projectId) ?? new Set();
  textKeepers.set(projectId, keepers.add(keeper));
  return () => keepers.delete(keeper);
}

/** A value as text to compare, without the PRISM results: derived on load, they can differ from the stored ones without an edit. */
const withoutResults = (value: unknown) => JSON.stringify(value, (key, inner: unknown) => (key === 'calculations' ? undefined : inner));

/** Whether cards kept everything the refused save changed, so nothing was undone and no toast says so. */
function keptByCards(attempted: PrismProject, refused: RefusedProjectSave): boolean {
  const kept = new Set([...(textKeepers.get(attempted.id) ?? [])].flatMap((keeper) => keeper(refused)));
  const changed = (Object.keys(attempted) as (keyof PrismProject)[]).filter(
    (field) => field !== 'updatedAt' && withoutResults(attempted[field]) !== withoutResults(refused.before[field]),
  );
  return changed.length > 0 && changed.every((field) => kept.has(field));
}

/**
 * A project save the DAL refused: drop the edits queued on top of it, put the stored copy back
 * (on a 409, the copy someone else saved; on a 404 there is none, and the project goes) and say
 * why, unless an open card kept the text and says so itself. Once the browser's saved data is
 * gone, the screen holds the only copy, so it stays.
 */
function refusedSave(project: PrismProject, error: unknown): void {
  const { status, current: theirs } = error instanceof DalHttpError ? error : { status: undefined, current: undefined };
  const before = storedProjects.get(project.id);
  let restored: PrismProject | undefined;
  if (error instanceof StorageClearedError) {
    pendingProjectUpdates.delete(project.id);
  } else {
    if (status === 404) storedProjects.delete(project.id);
    else if (theirs) storedProjects.set(project.id, theirs);
    restored = undoProjectEdits(project.id);
    if (status === 404) putBackInStore?.(project.id, undefined);
  }
  // Nothing to try again on a deleted project: its cards go with it.
  if (before && status !== 404 && keptByCards(project, { before, error, ...(theirs && { theirs }), ...(status !== undefined && { status }), ...(!restored && { stillShown: true }) })) {
    console.error('DAL write failed:', error);
    return;
  }
  reportRefusedSave(error, `“${(restored ?? before ?? project).name}”`, restored ? 'undone' : 'kept');
}

/** What a project's stage, gate and status rest on: one side's change to them can rule out the other's. */
const STANDING = ['stage', 'gateNumber', 'status', 'processVariant', 'trackType'] as const;

type Evaluations = PrismProject['prismEvaluations'];

/** Evaluations without these raters, and without one that holds nothing else, as an Undo of its only run leaves them. */
function withoutRaters(evaluations: Evaluations, ids: ReadonlySet<string>): Evaluations {
  return evaluations.flatMap((evaluation) => {
    const raters = evaluation.raters.filter(({ id }) => !ids.has(id));
    if (raters.length === 0 && evaluation.raters.length > 0 && !evaluation.prompts && !evaluation.stage1) return [];
    return [{ ...evaluation, raters, raterScores: evaluation.raterScores.filter(({ raterId }) => !ids.has(raterId)) }];
  });
}

/**
 * My scores with the AI runs as theirs has them: those added since `before`, and not those of agents that were
 * taken out since. A run counts in nobody's score, so neither side loses one. Null when anything else of their
 * evaluations differs.
 */
function withTheirRuns(before: PrismProject, mine: PrismProject, theirs: PrismProject): Evaluations | null {
  const ratersOf = ({ prismEvaluations }: PrismProject) => prismEvaluations.flatMap(({ raters }) => raters);
  const idsOf = (raters: { id: string }[]) => new Set(raters.map(({ id }) => id));
  const [known, stored] = [idsOf(ratersOf(before)), idsOf(ratersOf(theirs))];
  const added = idsOf(ratersOf(theirs).filter(({ id, type }) => type === 'ai-generated' && !known.has(id)));
  const gone = idsOf(ratersOf(before).filter(({ id, aiRun }) => aiRun?.source === 'agent' && !stored.has(id)));
  const undated = (evaluations: Evaluations) => withoutResults(evaluations.map((evaluation) => ({ ...evaluation, updatedAt: '' })));
  if (undated(withoutRaters(theirs.prismEvaluations, added)) !== undated(withoutRaters(before.prismEvaluations, gone))) return null;
  const kept = withoutRaters(mine.prismEvaluations, gone);
  const last = kept.at(-1);
  if (!last) return theirs.prismEvaluations;
  return kept.map((evaluation) => {
    // A run and I each made the project's first evaluation: the run joins mine.
    const from = theirs.prismEvaluations.filter(({ id }) => id === evaluation.id || (evaluation === last && !kept.some((other) => other.id === id)));
    return {
      ...evaluation,
      raters: [...evaluation.raters, ...from.flatMap(({ raters }) => raters.filter(({ id }) => added.has(id)))],
      raterScores: [...evaluation.raterScores, ...from.flatMap(({ raterScores }) => raterScores.filter(({ raterId }) => added.has(raterId)))],
    };
  });
}

/**
 * My edits of the project stored as `before`, made again on the copy someone else stored since. Null
 * when we both changed one field, its PRISM scores (but for AI runs that came or went) or where it stands: then theirs
 * is shown, and mine is refused.
 */
function onTopOfTheirs(before: PrismProject, mine: PrismProject, theirs: PrismProject): PrismProject | null {
  const moved = (project: PrismProject) => STANDING.some((key) => project[key] !== before[key]);
  const scored = (project: PrismProject) => withoutResults(project.prismEvaluations) !== withoutResults(before.prismEvaluations);
  const prismEvaluations = !scored(mine) ? theirs.prismEvaluations : !scored(theirs) ? mine.prismEvaluations : withTheirRuns(before, mine, theirs);
  if ((moved(mine) && moved(theirs)) || prismEvaluations === null) return null;
  // Results differ on both sides without a clash: left out here, and worked out again as the project settles.
  const inputsOf = ({ financials, ...project }: PrismProject): PrismProject => {
    const { riskReturnRatio: _rrr, productivityIndex: _pi, probabilityTechnicalSuccess: _pt, probabilityOverallSuccess: _ps, ...inputs } = financials;
    const ahead = inputs.resourcesRemainingUnit === 'dollars' ? { resourcesRemaining: 0 } : {};
    return { ...project, updatedAt: '', prismEvaluations: [], financials: { ...inputs, pv: 0, ecv: null, ...ahead } };
  };
  const { merged, clashes } = mergeEdits(inputsOf(before), inputsOf(mine), inputsOf(theirs));
  if (clashes.length > 0) return null;
  // They brought the project back, so the reason I gave for its Kill would be dropped unseen.
  if (merged.status !== 'killed' && merged.killReason !== theirs.killReason) return null;
  return settleProject({ ...merged, prismEvaluations }, theirs, new Date().toISOString(), { gateEdited: true });
}

/** How often a project's saves were refused, so that one made on top of a refused one is not made again. */
const refusals = new Map<string, number>();

/** Each project's latest write, while it has no answer. */
const latestWrite = new Map<string, Promise<boolean>>();

/**
 * Runs one write that stores `project`, and settles what the store shows. Resolves to whether it was
 * stored. When it fails with a later write of the project on its way, that one decides: it carries
 * this one's change too, so undoing it here would show less than the server holds. One refused for
 * someone else's change is made again on their copy (`onTopOfTheirs`). A write that stores more than
 * the project (`alone`) is in no later one, and is not made again: the meeting decided on what it saw.
 */
function writeProject(project: PrismProject, write: (dal: DataAccessLayer) => Promise<unknown>, { alone = false, triesLeft = 3 } = {}): Promise<boolean> {
  const dal = tryGetDAL();
  // No DAL (unit tests that don't exercise persistence): nothing to save, nothing failed.
  if (!dal) return Promise.resolve(true);
  const refusedBefore = refusals.get(project.id);
  const run = async (): Promise<boolean> => {
    try {
      await write(dal);
      storedProjects.set(project.id, project);
      return true;
    } catch (error) {
      const later = latestWrite.get(project.id);
      const { status, current: theirs } = error instanceof DalHttpError ? error : { status: undefined, current: undefined };
      if (later && later !== turn && !alone && status !== 404) {
        console.error('DAL write failed:', error);
        return later;
      }
      const before = storedProjects.get(project.id);
      if (theirs && before && !alone && triesLeft > 0 && refusals.get(project.id) === refusedBefore) {
        const merged = onTopOfTheirs(before, pendingProjectUpdates.get(project.id) ?? project, theirs);
        if (merged) {
          pendingProjectUpdates.delete(project.id);
          storedProjects.set(project.id, theirs);
          putBackInStore?.(project.id, merged);
          return writeProject(merged, (next) => next.projects.update(merged.id, merged), { triesLeft: triesLeft - 1 });
        }
      }
      refusals.set(project.id, (refusedBefore ?? 0) + 1);
      refusedSave(project, error);
      return false;
    }
  };
  const turn = trackSave(run());
  latestWrite.set(project.id, turn);
  void turn.finally(() => {
    if (latestWrite.get(project.id) === turn) latestWrite.delete(project.id);
  });
  return turn;
}

/** Stores a new project; the caller adds it to the store once this resolves true. */
export function saveNewProject(project: PrismProject): Promise<boolean> {
  return writeProject(project, (dal) => dal.projects.create(project));
}

/**
 * Stores a project now, by a write that stores more with it (a gate decision's review). The write
 * carries the whole project, so the edits queued for it go along.
 */
export function saveProjectNow(project: PrismProject, write: (dal: DataAccessLayer) => Promise<unknown>): Promise<boolean> {
  pendingProjectUpdates.delete(project.id);
  return writeProject(project, write, { alone: true });
}

/** Deletes a project the store no longer shows. A refused delete puts it back; resolves to whether it is gone. */
export async function deleteStoredProject(project: PrismProject): Promise<boolean> {
  pendingProjectUpdates.delete(project.id);
  const dal = tryGetDAL();
  if (!dal) return true;
  try {
    await trackSave(dal.projects.delete(project.id));
    storedProjects.delete(project.id);
    return true;
  } catch (error) {
    putBackInStore?.(project.id, storedProjects.get(project.id) ?? project);
    reportRefusedSave(error, `“${project.name}”`, 'back');
    return false;
  }
}

/**
 * Change one stored project from inside a slice's Immer producer: apply `edit`,
 * then settle the project (stage moves gate, financials re-derived, updatedAt
 * stamped; see modules/projects/model/project-lifecycle.ts). Returns the project to save, or
 * undefined when it is missing, the edit changed nothing or it may not stand (`editRefusal`, whose
 * words the user sees); a recorded decision passes `viaGateDecision`, and the gate it sets stands.
 */
export function editProject(
  state: AppStore,
  projectId: string,
  edit: (project: Draft<PrismProject>) => void,
  { viaGateDecision = false }: { viaGateDecision?: boolean } = {},
): PrismProject | undefined {
  const index = state.prismProjects.findIndex((candidate) => candidate.id === projectId);
  if (index === -1) {
    console.error(`[prism-project-write] project ${projectId} not found`);
    return undefined;
  }

  const before = current(state.prismProjects[index]!);
  // The block body drops whatever `edit` returns: Immer rejects a producer that returns a value.
  const edited = produce(before, (draft) => { edit(draft); });
  if (edited === before) return undefined;
  const refused = editRefusal(edited, before, { viaGateDecision });
  if (refused) {
    console.error(`[prism-project-write] project ${projectId}: ${refused}`);
    toast.error(refused);
    return undefined;
  }

  const settled = settleProject(edited, before, new Date().toISOString(), { gateEdited: viaGateDecision });
  state.prismProjects[index] = settled;
  return settled;
}

/** Change one stored project (see `editProject`) and queue its save. */
export function updateProject(
  set: StoreApi<AppStore>['setState'],
  projectId: string,
  edit: (project: Draft<PrismProject>, state: AppStore) => void,
): void {
  let saved: PrismProject | undefined;
  set(
    produce((state: AppStore) => {
      saved = editProject(state, projectId, (project) => edit(project, state));
    }),
  );
  persistPrismProjectUpdate(saved);
}

/** Queue the save of a project `editProject` returned; undefined (nothing changed) saves nothing. */
export function persistPrismProjectUpdate(updated: PrismProject | undefined): void {
  if (!updated) return;
  pendingProjectUpdates.set(updated.id, updated);
  saveOnPageClose();

  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
  }

  // In the browser there is no request to spare, and Firefox can cut off the script of a page that is
  // closing, which loses an edit still waiting: so it is saved at once.
  dalWriteTimer = setTimeout(flushQueuedPrismProjectWrites, isAuthEnabled() ? TEAM_SAVE_DELAY_MS : 0);
}

/** Whether an edit still waits to be saved. */
export const hasQueuedProjectEdits = (): boolean => pendingProjectUpdates.size > 0;

/** Save the queued projects now. Resolves true when every save went through. */
export async function flushQueuedPrismProjectWrites(): Promise<boolean> {
  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
    dalWriteTimer = null;
  }

  if (pendingProjectUpdates.size === 0) return true;

  const writes = Array.from(pendingProjectUpdates.values());
  pendingProjectUpdates.clear();

  const saved = await Promise.all(writes.map((project) => writeProject(project, (dal) => dal.projects.update(project.id, project))));
  return saved.every(Boolean);
}

export function resetPrismProjectWriteQueueForTests(): void {
  if (dalWriteTimer) {
    clearTimeout(dalWriteTimer);
    dalWriteTimer = null;
  }

  pendingProjectUpdates.clear();
  storedProjects.clear();
  latestWrite.clear();
  refusals.clear();
}

function handleVisibilityFlush(): void {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    flushQueuedPrismProjectWrites();
  }
}

/** A field that saves when it is left, such as an amount, is left now; then everything queued goes. */
function handlePageHide(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  void flushQueuedPrismProjectWrites();
}

/** A team's save takes a round trip, and one waiting behind another has not left yet: leaving would lose it. */
function warnWhileSaving(event: BeforeUnloadEvent): void {
  if (!isAuthEnabled()) return;
  void flushQueuedPrismProjectWrites();
  if (savesInFlight()) event.preventDefault();
}

/** Saves what is typed or queued as the page closes; the projects slice calls it when it loads. */
export function saveOnPageClose(): void {
  if (flushListenersRegistered || typeof window === 'undefined') return;

  window.addEventListener('beforeunload', warnWhileSaving);
  window.addEventListener('pagehide', handlePageHide);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityFlush);
  }

  flushListenersRegistered = true;
}
