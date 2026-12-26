import { currentMonteCarlo } from '@/modules/financials/model';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { DalHttpError, resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { reviewGate } from '@/modules/gates/model/decision-outcome';
import type { GateDecisionInput } from '@/modules/gates/state/gate-review-slice';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { calculateAllFinancials } from '@/modules/financials/model';
import type { PrismProject } from '@/modules/projects/model';
import { flushQueuedPrismProjectWrites, resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

function makeLocalStorageMock() {
  const store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      Object.keys(store).forEach((k) => delete store[k]);
    }),
  };
}

const STORAGE_KEY = 'prismos-gate-reviews';

const PROJECTS_KEY = 'prismos-prism-projects';
/** Full process, in development: its next review is Gate 4. */
const PROJECT = makeProject({ id: 'p-test', stage: 'development', gateNumber: 3 });

function makeReviewInput(overrides: Partial<GateDecisionInput> = {}): GateDecisionInput {
  return {
    projectId: 'p-test',
    gateNumber: overrides.projectId === undefined ? (reviewGate(project()) ?? 0) : 0,
    reviewDate: '2026-04-25',
    attendees: [],
    deliverables: [],
    mustMeet: [],
    shouldMeet: [],
    decision: 'go',
    rationale: 'Solid business case, on plan, resourced.',
    ...overrides,
  };
}

const project = (): PrismProject => useStore.getState().prismProjects.find((p) => p.id === 'p-test')!;

describe('gate-review-slice', () => {
  let lsMock: ReturnType<typeof makeLocalStorageMock>;

  beforeEach(() => {
    vi.clearAllMocks();
    lsMock = makeLocalStorageMock();
    Object.defineProperty(window, 'localStorage', { value: lsMock, writable: true });
    lsMock.setItem(PROJECTS_KEY, JSON.stringify([PROJECT]));
    resetDALForTests();
    resetStorageFailuresForTests();
    setDAL(localStorageDAL);
    useStore.setState({
      prismProjects: [PROJECT],
      gateReviews: [],
      isGateReviewsHydrated: false,
    });
  });

  afterEach(() => {
    resetPrismProjectWriteQueueForTests();
    resetDALForTests();
    vi.restoreAllMocks();
  });

  describe('recordGateDecision', () => {
    it('appends a review at the gate that closes the stage, with id and timestamps', () => {
      const recorded = useStore.getState().recordGateDecision(makeReviewInput());

      const reviews = useStore.getState().gateReviews;
      expect(reviews).toEqual([recorded]);
      expect(reviews[0]!.id).toMatch(/^gr-/);
      expect(reviews[0]!.gateNumber).toBe(4);
      expect(reviews[0]!.createdAt).toBeTruthy();
      expect(reviews[0]!.updatedAt).toBeTruthy();
    });

    it('keeps what was known of the assumptions due by the gate, and of any proved wrong already, in the words they had', () => {
      const at = '2026-04-01T00:00:00.000Z';
      const assumptions = [
        { id: 'a', text: 'Converters pay the premium', gate: 4, createdAt: at },
        { id: 'b', text: 'No new air permit', gate: 3, result: { held: true, at }, createdAt: at },
        { id: 'c', text: 'The line holds its yield', gate: 4, result: { held: false, at }, createdAt: at },
        { id: 'd', text: 'Two shifts are enough', gate: 5, createdAt: at },
        { id: 'e', text: 'The patent is granted', gate: 5, result: { held: false, at }, createdAt: at },
      ];
      useStore.setState({ prismProjects: [{ ...PROJECT, assumptions }] });
      const { id } = useStore.getState().recordGateDecision(makeReviewInput())!;
      const frozen = [
        { text: 'No new air permit', held: true },
        { text: 'The line holds its yield', held: false },
        { text: 'The patent is granted', held: false },
        { text: 'Converters pay the premium' },
      ];
      const kept = () => useStore.getState().gateReviews.find((review) => review.id === id)!.snapshot!.assumptions;
      expect(kept()).toEqual(frozen);

      useStore.getState().updatePrismProject('p-test', { assumptions: assumptions.map((assumption) => ({ ...assumption, text: 'Reworded' })) });
      expect(kept()).toEqual(frozen);
      // The answers are facts: undoing the decision leaves them.
      useStore.getState().deleteGateReview(id);
      expect(project()).toMatchObject({ gateNumber: 3, assumptions: [{ id: 'a' }, { result: { held: true } }, { result: { held: false } }, { id: 'd' }, { id: 'e' }] });
    });

    it('says nothing of assumptions where none was due', () => {
      const { snapshot } = useStore.getState().recordGateDecision(makeReviewInput())!;
      expect(snapshot).not.toHaveProperty('assumptions');
    });

    it('saves the review once, through the DAL', () => {
      useStore.getState().recordGateDecision(makeReviewInput());
      const saved = JSON.parse(lsMock.getItem(STORAGE_KEY) ?? '[]') as GateReviewRecord[];
      expect(saved).toHaveLength(1);
      expect(saved[0]!.id).toBe(useStore.getState().gateReviews[0]!.id);
    });

    it('stores the review and the moved project in one write, then says so', async () => {
      const record = vi.fn(localStorageDAL.gateReviews.record);
      const update = vi.fn(localStorageDAL.projects.update);
      setDAL({ ...localStorageDAL, gateReviews: { ...localStorageDAL.gateReviews, record }, projects: { ...localStorageDAL.projects, update } });
      const onSettled = vi.fn();

      const review = useStore.getState().recordGateDecision(makeReviewInput({ decision: 'kill' }), onSettled)!;
      expect(onSettled).not.toHaveBeenCalled();
      await vi.waitFor(() => expect(onSettled).toHaveBeenCalledExactlyOnceWith(true));
      await flushQueuedPrismProjectWrites();

      expect(record).toHaveBeenCalledExactlyOnceWith(review, project());
      expect(update).not.toHaveBeenCalled();
      expect(JSON.parse(lsMock.getItem(PROJECTS_KEY) ?? '[]')).toMatchObject([{ status: 'killed' }]);
    });

    it('a refused decision leaves neither the review nor the move', async () => {
      await useStore.getState().loadPrismData();
      const theirs = { ...PROJECT, name: 'Theirs', updatedAt: '2026-12-14T09:00:00.000Z' };
      const record = vi.fn().mockRejectedValue(new DalHttpError('DAL API error 409', 409, theirs));
      setDAL({ ...localStorageDAL, gateReviews: { ...localStorageDAL.gateReviews, record } });
      const onSettled = vi.fn();

      useStore.getState().recordGateDecision(makeReviewInput({ decision: 'kill' }), onSettled);
      await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());

      expect(useStore.getState().gateReviews).toEqual([]);
      expect(project()).toMatchObject({ name: 'Theirs', status: 'active', stage: 'development' });
      expect(onSettled).toHaveBeenCalledExactlyOnceWith(false);
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(
        'Someone else changed “Theirs”, so your change was not saved. Their version is shown.',
      );
    });

    it('preserves attendees, deliverables, and minutesSummary', () => {
      useStore.getState().recordGateDecision(
        makeReviewInput({
          attendees: [{ id: 'a1', name: 'Alex', role: 'Sponsor', signedOff: true }],
          deliverables: [{ id: 'd1', label: 'VoC', required: true, complete: true }],
          minutesSummary: 'Discussed risk mitigations.',
        }),
      );
      const r = useStore.getState().gateReviews[0]!;
      expect(r.attendees).toHaveLength(1);
      expect(r.deliverables).toHaveLength(1);
      expect(r.minutesSummary).toBe('Discussed risk mitigations.');
    });

    it('Go opens the next stage and records before, after and the snapshot at the new gate', () => {
      const review = useStore.getState().recordGateDecision(makeReviewInput({ nextGateDate: '2027-03-01' }))!;

      expect(project()).toMatchObject({ stage: 'testing', gateNumber: 4, status: 'active' });
      expect(review.before).toEqual({ stage: 'development', gateNumber: 3, status: 'active', nextGateDate: null, gateReviewRequestedAt: null, lcaStatus: null });
      expect(review.after).toEqual({ stage: 'testing', gateNumber: 4, status: 'active', nextGateDate: '2027-03-01', gateReviewRequestedAt: null, lcaStatus: null });
      expect(review.nextGateDate).toBe('2027-03-01');
      const atGate4 = calculateAllFinancials(PROJECT.financials, 4);
      expect(review.snapshot).toMatchObject({ gateNumber: 4, ecv: atGate4.ecv, resourcesRemaining: atGate4.resourcesRemaining });
      expect(project().financials.ecv).toBe(atGate4.ecv);
    });

    it('freezes the criterion scores and the Ps model in force with the decision', () => {
      const flagship = MATERIALS_PROJECTS.find((p) => p.id === 'proj-hffr-pa6')!;
      lsMock.setItem(PROJECTS_KEY, JSON.stringify([flagship]));
      // A model other than the default, so the test tells the portfolio's from the code's.
      const psModel = { type: 'linear' as const, linear: { slope: 1.2, intercept: -21 } };
      const settings = useStore.getState().portfolioSettings;
      useStore.setState({ prismProjects: [flagship], portfolioSettings: { ...settings, psModel } });

      const review = useStore.getState().recordGateDecision(
        makeReviewInput({ projectId: flagship.id, gateNumber: 5, decision: 'hold', rationale: 'Waiting for the plant trial results.' }),
      )!;

      expect(review.snapshot?.psModel).toEqual(psModel);
      expect(Object.keys(review.snapshot?.mainScores ?? {})).toHaveLength(7);
      expect(review.snapshot?.criteriaVersion).toBe(2);
      useStore.setState({ portfolioSettings: settings });
    });

    it('Go keeps the Monte Carlo summary run at the gate it leaves, and Undo makes it current again', () => {
      const summary = {
        config: {
          iterations: 10_000,
          pcDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
          pdDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
          pvDistribution: { type: 'uniform' as const, min: 0.5, max: 0.7 },
        },
        gateNumber: 3,
        p10: 1,
        p50: 2,
        p90: 3,
        mean: 2,
        probabilityPositive: 1,
        computedAt: '2026-04-01T00:00:00.000Z',
      };
      useStore.setState({ prismProjects: [{ ...PROJECT, financials: { ...PROJECT.financials, monteCarlo: summary } }] });

      const go = useStore.getState().recordGateDecision(makeReviewInput())!;

      expect(project().gateNumber).toBe(4);
      expect(currentMonteCarlo(project().financials, 4)).toBeUndefined();

      useStore.getState().deleteGateReview(go.id);

      expect(project().gateNumber).toBe(3);
      expect(currentMonteCarlo(project().financials, 3)).toMatchObject(summary);
    });

    it('Go sets the project\'s next gate date to the one agreed', () => {
      useStore.setState({ prismProjects: [{ ...PROJECT, nextGateDate: '2026-06-01' }] });
      useStore.getState().recordGateDecision(makeReviewInput({ nextGateDate: '2027-03-01' }));
      expect(project().nextGateDate).toBe('2027-03-01');
    });

    it('Conditional Go moves the project as a Go, keeps its conditions and sets the next gate date', () => {
      const conditions = [{ id: 'c1', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2027-01-31' }];
      const review = useStore.getState().recordGateDecision(
        makeReviewInput({ decision: 'conditional-go', conditions, nextGateDate: '2027-03-01' }),
      )!;
      expect(project()).toMatchObject({ stage: 'testing', gateNumber: 4, status: 'active', nextGateDate: '2027-03-01' });
      expect(review.conditions).toEqual(conditions);
    });

    it.each(['go', 'hold'] as const)('a %s clears a requested gate review', (decision) => {
      useStore.setState({ prismProjects: [{ ...PROJECT, gateReviewRequestedAt: '2026-12-01' }] });
      const review = useStore.getState().recordGateDecision(makeReviewInput({ decision }))!;
      expect('gateReviewRequestedAt' in project()).toBe(false);
      expect(review.before?.gateReviewRequestedAt).toBe('2026-12-01');
      expect(review.after?.gateReviewRequestedAt).toBeNull();
    });

    it('Kill marks the project killed and dates it', () => {
      useStore.getState().recordGateDecision(makeReviewInput({ decision: 'kill' }));
      expect(project()).toMatchObject({ stage: 'development', gateNumber: 3, status: 'killed' });
      expect(project().killedAt).toBeTruthy();
    });

    it('Kill stores its reason on the project and in the review, and Undo takes it off the project', () => {
      const review = useStore.getState().recordGateDecision({ ...makeReviewInput({ decision: 'kill' }), killReason: 'licensed-out' })!;
      expect(project()).toMatchObject({ status: 'killed', killReason: 'licensed-out' });
      expect(review.after?.killReason).toBe('licensed-out');
      expect(review.before).not.toHaveProperty('killReason');
      expect(review).not.toHaveProperty('killReason');

      useStore.getState().deleteGateReview(review.id);
      expect(project().status).toBe('active');
      expect(project()).not.toHaveProperty('killReason');
    });

    it('Recycle returns to the chosen stage at its opening gate', () => {
      useStore.getState().recordGateDecision({ ...makeReviewInput({ decision: 'recycle' }), returnStage: 'scoping' });
      expect(project()).toMatchObject({ stage: 'scoping', gateNumber: 1, status: 'active' });
    });

    it('saves the moved project through the DAL', () => {
      useStore.getState().recordGateDecision(makeReviewInput());
      flushQueuedPrismProjectWrites();
      const saved = JSON.parse(lsMock.getItem(PROJECTS_KEY) ?? '[]') as PrismProject[];
      expect(saved[0]).toMatchObject({ stage: 'testing', gateNumber: 4 });
    });

    it.each(['killed', 'completed'] as const)('refuses a review on a %s project', (status) => {
      useStore.setState({ prismProjects: [{ ...PROJECT, status }] });
      expect(useStore.getState().recordGateDecision(makeReviewInput())).toBeUndefined();
      expect(useStore.getState().gateReviews).toEqual([]);
      expect(project().status).toBe(status);
    });

    it('refuses a review of a gate the project has passed since the form opened', () => {
      const input = makeReviewInput();
      const gate = input.gateNumber;
      expect(useStore.getState().recordGateDecision(input)).toMatchObject({ gateNumber: gate });
      const after = project();
      expect(useStore.getState().recordGateDecision(input)).toBeUndefined();
      expect(useStore.getState().gateReviews).toHaveLength(1);
      expect(project()).toBe(after);
    });

    it('refuses a review where no gate closes the stage', () => {
      useStore.setState({ prismProjects: [{ ...PROJECT, stage: 'launch', gateNumber: 5 }] });
      expect(useStore.getState().recordGateDecision(makeReviewInput())).toBeUndefined();
      expect(useStore.getState().gateReviews).toEqual([]);
    });
  });

  describe('updateGateReview', () => {
    it('patches a review and bumps updatedAt', () => {
      useStore.getState().recordGateDecision(makeReviewInput());
      const id = useStore.getState().gateReviews[0]!.id;
      const originalUpdatedAt = useStore.getState().gateReviews[0]!.updatedAt;

      // Wait a tick so timestamp differs
      vi.useFakeTimers();
      vi.setSystemTime(new Date(Date.now() + 1000));

      useStore.getState().updateGateReview(id, { rationale: 'Risk profile shifted significantly.' });

      const updated = useStore.getState().gateReviews[0]!;
      expect(updated.decision).toBe('go');
      expect(updated.rationale).toBe('Risk profile shifted significantly.');
      expect(updated.updatedAt).not.toBe(originalUpdatedAt);

      vi.useRealTimers();
    });

    it('is a no-op when id does not exist', () => {
      useStore.getState().recordGateDecision(makeReviewInput());
      const before = useStore.getState().gateReviews.length;

      useStore.getState().updateGateReview('does-not-exist', { rationale: 'Nothing to patch here at all.' });

      expect(useStore.getState().gateReviews).toHaveLength(before);
    });
  });

  describe('markGateConditionMet', () => {
    it('dates the condition met in the review that holds it, and saves the review', () => {
      const conditions = [
        { id: 'c1', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2027-01-31' },
        { id: 'c2', text: 'Feedstock contract signed', owner: 'Ingrid', dueDate: '2027-01-31' },
      ];
      const review = useStore.getState().recordGateDecision(makeReviewInput({ decision: 'conditional-go', conditions }))!;

      useStore.getState().markGateConditionMet(review.id, 'c2');

      const [c1, c2] = useStore.getState().gateReviews[0]!.conditions!;
      expect(c1).not.toHaveProperty('metAt');
      expect(c2!.metAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      const [saved] = JSON.parse(lsMock.getItem(STORAGE_KEY) ?? '[]') as GateReviewRecord[];
      expect(saved!.conditions![1]!.metAt).toBe(c2!.metAt);
    });
  });

  describe('deleteGateReview', () => {
    it('deletes the latest review and puts the project back where it stood, in the store and in storage', async () => {
      const review = useStore.getState().recordGateDecision(makeReviewInput())!;
      expect(JSON.parse(lsMock.getItem(PROJECTS_KEY) ?? '[]')).toMatchObject([{ stage: 'testing' }]);

      const undone = new Promise<boolean>((resolve) => {
        expect(useStore.getState().deleteGateReview(review.id, resolve)).toBe(true);
      });

      expect(useStore.getState().gateReviews).toEqual([]);
      expect(project()).toMatchObject({ stage: 'development', gateNumber: 3, status: 'active' });
      expect(await undone).toBe(true);
      expect(JSON.parse(lsMock.getItem(STORAGE_KEY) ?? '[]')).toEqual([]);
      expect(JSON.parse(lsMock.getItem(PROJECTS_KEY) ?? '[]')).toMatchObject([{ stage: 'development', gateNumber: 3, status: 'active' }]);
    });

    it('changes nothing when the process no longer has the stage to go back to, and says why', async () => {
      // Recycled from testing to development, then moved to the TD process, which has no testing stage.
      const atGate5 = makeProject({ id: 'p-test', stage: 'testing', gateNumber: 4 });
      lsMock.setItem(PROJECTS_KEY, JSON.stringify([atGate5]));
      await useStore.getState().loadPrismData();
      const recycle = useStore.getState().recordGateDecision(makeReviewInput({ decision: 'recycle', returnStage: 'development' }))!;
      useStore.getState().updatePrismProject('p-test', { processVariant: 'td' });
      await flushQueuedPrismProjectWrites();
      const before = [project(), lsMock.getItem(PROJECTS_KEY), lsMock.getItem(STORAGE_KEY)];

      expect(useStore.getState().deleteGateReview(recycle.id)).toBe(false);

      expect(useStore.getState().gateReviews.map((r) => r.id)).toEqual([recycle.id]);
      expect([project(), lsMock.getItem(PROJECTS_KEY), lsMock.getItem(STORAGE_KEY)]).toEqual(before);
      expect(toast.error).toHaveBeenCalledExactlyOnceWith("This decision cannot be undone: the project's process has no Testing stage now.");
    });

    it('keeps the review when the project cannot be saved', async () => {
      await useStore.getState().loadPrismData();
      const review = useStore.getState().recordGateDecision(makeReviewInput())!;
      await vi.waitFor(() => expect(JSON.parse(lsMock.getItem(STORAGE_KEY) ?? '[]')).toHaveLength(1));
      setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update: vi.fn().mockRejectedValue(new Error('offline')) } });
      const onSettled = vi.fn();

      expect(useStore.getState().deleteGateReview(review.id, onSettled)).toBe(true);
      await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());

      expect(useStore.getState().gateReviews.map((r) => r.id)).toEqual([review.id]);
      expect(project()).toMatchObject({ stage: 'testing', gateNumber: 4 });
      expect(JSON.parse(lsMock.getItem(STORAGE_KEY) ?? '[]')).toHaveLength(1);
      expect(onSettled).toHaveBeenCalledExactlyOnceWith(false);
    });

    it('restores the gate the project held, even one the map would not give its stage', () => {
      // Saved by an older version: business-case at Gate 3 (the map gives business-case Gate 2).
      useStore.setState({ prismProjects: [{ ...PROJECT, stage: 'business-case', gateNumber: 3 }] });
      const review = useStore.getState().recordGateDecision(makeReviewInput())!;
      expect(project()).toMatchObject({ stage: 'development', gateNumber: 3 });

      useStore.getState().deleteGateReview(review.id);

      expect(project()).toMatchObject({ stage: 'business-case', gateNumber: 3 });
      expect(project().financials.ecv).toBe(calculateAllFinancials(PROJECT.financials, 3).ecv);
    });

    it('puts back the next gate date the project had before a Go set a new one', () => {
      useStore.setState({ prismProjects: [{ ...PROJECT, nextGateDate: '2026-12-01' }] });
      const go = useStore.getState().recordGateDecision(makeReviewInput({ nextGateDate: '2027-03-01' }))!;
      expect(project().nextGateDate).toBe('2027-03-01');

      useStore.getState().deleteGateReview(go.id);

      expect(project()).toMatchObject({ stage: 'development', gateNumber: 3, nextGateDate: '2026-12-01' });
    });

    it('clears a next gate date the project did not have before the Go', () => {
      const go = useStore.getState().recordGateDecision(makeReviewInput({ nextGateDate: '2027-03-01' }))!;

      useStore.getState().deleteGateReview(go.id);

      expect('nextGateDate' in project()).toBe(false);
    });

    it('puts back a gate review request the decision cleared', () => {
      useStore.setState({ prismProjects: [{ ...PROJECT, gateReviewRequestedAt: '2026-12-01' }] });
      const hold = useStore.getState().recordGateDecision(makeReviewInput({ decision: 'hold' }))!;

      useStore.getState().deleteGateReview(hold.id);

      expect(project().gateReviewRequestedAt).toBe('2026-12-01');
    });

    it('puts back the LCA status the review changed, or clears one it added', () => {
      useStore.setState({ prismProjects: [{ ...PROJECT, lcaStatus: 'preliminary' }] });
      const go = useStore.getState().recordGateDecision(makeReviewInput({ lcaStatus: 'full' }))!;
      expect(project().lcaStatus).toBe('full');
      useStore.getState().deleteGateReview(go.id);
      expect(project().lcaStatus).toBe('preliminary');

      useStore.setState({ prismProjects: [PROJECT] });
      const hold = useStore.getState().recordGateDecision(makeReviewInput({ decision: 'hold', lcaStatus: 'full' }))!;
      useStore.getState().deleteGateReview(hold.id);
      expect('lcaStatus' in project()).toBe(false);
    });

    it('leaves an LCA status the review did not change, though it was edited since', () => {
      const hold = useStore.getState().recordGateDecision(makeReviewInput({ decision: 'hold' }))!;
      useStore.setState({ prismProjects: [{ ...project(), lcaStatus: 'full' }] });
      useStore.getState().deleteGateReview(hold.id);
      expect(project().lcaStatus).toBe('full');
    });

    it('takes the later in the store as the latest of two recorded at the same instant', () => {
      const at = '2026-04-25T10:00:00.000Z';
      const recordedAt = (id: string): GateReviewRecord => ({
        ...makeReviewInput(), id, gateNumber: 4, createdAt: at, updatedAt: at,
        before: { stage: 'development', gateNumber: 3, status: 'active' },
      });
      useStore.setState({ gateReviews: [recordedAt('gr-b'), recordedAt('gr-a')] });

      expect(useStore.getState().deleteGateReview('gr-b')).toBe(false);
      expect(useStore.getState().deleteGateReview('gr-a')).toBe(true);
    });

    it('refuses any review but the latest', () => {
      const hold = useStore.getState().recordGateDecision(makeReviewInput({ decision: 'hold' }))!;
      useStore.getState().recordGateDecision(makeReviewInput());

      expect(useStore.getState().deleteGateReview(hold.id)).toBe(false);
      expect(useStore.getState().gateReviews).toHaveLength(2);
      expect(project().stage).toBe('testing');
    });

    it('returns false when id does not exist', () => {
      expect(useStore.getState().deleteGateReview('nope')).toBe(false);
    });
  });

  describe('loadGateReviews', () => {
    it('sets isGateReviewsHydrated=true after load', async () => {
      expect(useStore.getState().isGateReviewsHydrated).toBe(false);
      await useStore.getState().loadGateReviews();
      expect(useStore.getState().isGateReviewsHydrated).toBe(true);
    });

    it('hydrates through the DAL', async () => {
      const seed: GateReviewRecord[] = [
        {
          id: 'gr-seed-1',
          projectId: 'p-seed',
          gateNumber: 2,
          reviewDate: '2026-03-01',
          attendees: [],
          deliverables: [],
          mustMeet: [],
          shouldMeet: [],
          decision: 'hold',
          rationale: 'Need additional VoC data before commitment.',
          createdAt: '2026-03-01T00:00:00.000Z',
          updatedAt: '2026-03-01T00:00:00.000Z',
        },
      ];
      lsMock.setItem(STORAGE_KEY, JSON.stringify(seed));

      await useStore.getState().loadGateReviews();
      expect(useStore.getState().gateReviews).toHaveLength(1);
      expect(useStore.getState().gateReviews[0]!.id).toBe('gr-seed-1');
    });

    it('skips invalid records during hydration (silent recovery)', async () => {
      lsMock.setItem(
        STORAGE_KEY,
        JSON.stringify([
          { id: 'gr-good', projectId: 'p', gateNumber: 1, reviewDate: '2026-01-01', attendees: [], deliverables: [], decision: 'go', rationale: 'ok', createdAt: '2026-01-01', updatedAt: '2026-01-01' },
          { id: 'invalid' /* missing required fields */ },
        ]),
      );

      await useStore.getState().loadGateReviews();
      const reviews = useStore.getState().gateReviews;
      expect(reviews).toHaveLength(1);
      expect(reviews[0]!.id).toBe('gr-good');
    });

    it('returns empty array when localStorage has malformed JSON', async () => {
      lsMock.setItem(STORAGE_KEY, '{not-json');

      await useStore.getState().loadGateReviews();
      expect(useStore.getState().gateReviews).toEqual([]);
    });
  });
});
