import { produce } from 'immer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppStore } from '@/composition/store/index';
import type { DataAccessLayer } from '@/composition/data/dal';
import { localStorageDAL } from '@/composition/data/dal-client';
import { DalHttpError, OutdatedPageError, StorageFullError } from '@/composition/data/dal-http-error';
import type { GroupEstimate } from '@/modules/financials/model';
import { deriveFinancials } from '@/modules/projects/model';
import { settleProject } from '@/modules/projects/model/project-lifecycle';
import type { PrismEvaluationModel, PrismProject, ProjectRisk } from '@/modules/projects/model';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import {
  editProject,
  flushQueuedPrismProjectWrites,
  persistPrismProjectUpdate,
  resetPrismProjectWriteQueueForTests,
  saveProjectNow,
  updateProject,
} from '../prism-project-write';
import { savesSettled } from '@/composition/store/shared-records';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

function makeLocalStorageMock() {
  const store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { Object.keys(store).forEach((key) => delete store[key]); }),
    get _store() { return store; },
  };
}

const ZERO_FINANCIALS = {
  devCost: 0,
  commercializationCost: 0,
  validationCost: 0,
  feasibilityCost: 0,
  discountRate: 0.05,
  cashFlows: [],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  resourcesRemaining: 100_000,
  resourcesRemainingUnit: 'dollars' as const,
  pv: 0,
  ecv: 0,
};

function makeProject(id: string, name = `Project ${id}`): PrismProject {
  return {
    id,
    portfolioId: 'portfolio-1',
    name,
    description: `Description for ${name}`,
    stage: 'development',
    gateNumber: 3,
    innovationType: 'adjacent',
    status: 'active',
    trl: 5,
    processVariant: 'full',
    trackType: 'commercial',
    sponsor: 'CTO',
    lead: 'PM One',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    financials: ZERO_FINANCIALS,
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const risk = (id: string): ProjectRisk => ({ id, title: id, category: 'technical', likelihood: 'low', impact: 'low', status: 'open', createdAt: '2026-01-01T00:00:00.000Z' });
const evaluation = (id: string): PrismEvaluationModel => ({
  id, projectId: 'proj-1', name: id, mode: 'individual', raters: [], raterScores: [], criteriaVersion: 2,
  calculations: { mainScores: {}, scoredCriteria: 0, totalScore: null, ps: null, psModel: 'lookup' }, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
});

describe('prism-project-write', () => {
  let localStorage: ReturnType<typeof makeLocalStorageMock>;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetDALForTests();
    resetPrismProjectWriteQueueForTests();
  });

  afterEach(() => {
    flushQueuedPrismProjectWrites();
    resetDALForTests();
    resetPrismProjectWriteQueueForTests();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('saves in the browser at once, the edits of one moment in one write, without waiting for the page to close', async () => {
    localStorage._store['prismos-prism-projects'] = JSON.stringify([makeProject('proj-1', 'First Draft')]);
    setDAL(localStorageDAL);

    persistPrismProjectUpdate(makeProject('proj-1', 'Draft A'));
    persistPrismProjectUpdate(makeProject('proj-1', 'Draft B'));

    vi.advanceTimersByTime(0);
    await Promise.resolve();

    expect(localStorage.setItem.mock.calls.filter(([key]) => key === 'prismos-prism-projects')).toHaveLength(1);
    expect(JSON.parse(localStorage._store['prismos-prism-projects'])).toMatchObject([
      { id: 'proj-1', name: 'Draft B' },
    ]);
  });

  it('settles an edit in the store at once, and then saves it', async () => {
    localStorage._store['prismos-prism-projects'] = JSON.stringify([makeProject('proj-1')]);
    setDAL(localStorageDAL);
    useStore.setState({ prismProjects: [makeProject('proj-1')] });

    updateProject(useStore.setState, 'proj-1', (project) => {
      project.name = 'Renamed';
    });

    const edited = useStore.getState().prismProjects[0]!;
    expect(edited).toMatchObject({ name: 'Renamed' });
    expect(edited.updatedAt).not.toBe('2026-01-01T00:00:00.000Z');
    expect(localStorage.setItem).not.toHaveBeenCalled();

    vi.advanceTimersByTime(750);
    await Promise.resolve();

    expect(JSON.parse(localStorage._store['prismos-prism-projects'])).toMatchObject([
      { id: 'proj-1', name: 'Renamed', updatedAt: edited.updatedAt },
    ]);
  });

  it('refuses a stage move across a gate that no gate decision made', () => {
    setDAL(localStorageDAL);
    const project = makeProject('proj-1');
    useStore.setState({ prismProjects: [project] });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    updateProject(useStore.setState, 'proj-1', (draft) => {
      draft.stage = 'launch';
      draft.name = 'Renamed';
    });
    vi.runAllTimers();

    expect(useStore.getState().prismProjects[0]).toBe(project);
    expect(localStorage.setItem).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('Moving to that stage takes a gate decision.'));
  });

  it('lets a gate decision move the stage across a gate, at the gate it sets', () => {
    useStore.setState({ prismProjects: [makeProject('proj-1')] });

    useStore.setState(
      produce((state: AppStore) => {
        editProject(state, 'proj-1', (draft) => { draft.stage = 'testing'; draft.gateNumber = 4; }, { viaGateDecision: true });
      }),
    );

    expect(useStore.getState().prismProjects[0]).toMatchObject({ stage: 'testing', gateNumber: 4 });
  });

  it('refuses a process variant that has no stage for the project', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.setState({ prismProjects: [{ ...makeProject('proj-1'), stage: 'testing', gateNumber: 4 }] });

    useStore.setState(
      produce((state: AppStore) => {
        editProject(state, 'proj-1', (draft) => { draft.processVariant = 'td'; });
      }),
    );

    expect(useStore.getState().prismProjects[0]).toMatchObject({ processVariant: 'full', stage: 'testing' });
    expect(error).toHaveBeenCalled();
  });

  it('refuses a track its process variant does not serve, and moves both together', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.setState({ prismProjects: [makeProject('proj-1')] });

    useStore.setState(
      produce((state: AppStore) => {
        editProject(state, 'proj-1', (draft) => { draft.trackType = 'ai-adoption'; });
      }),
    );
    expect(useStore.getState().prismProjects[0]).toMatchObject({ trackType: 'commercial', processVariant: 'full' });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('AI-adoption projects, and only they, run on the RAPID process.'));

    useStore.setState(
      produce((state: AppStore) => {
        editProject(state, 'proj-1', (draft) => { draft.trackType = 'ai-adoption'; draft.processVariant = 'rapid'; });
      }),
    );
    expect(useStore.getState().prismProjects[0]).toMatchObject({ trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2 });
    expect(useStore.getState().prismProjects[0]!.financials.ecv).toBeNull();
  });

  it('neither stamps nor saves an edit that changes nothing', () => {
    setDAL(localStorageDAL);
    const project = makeProject('proj-1');
    useStore.setState({ prismProjects: [project] });

    updateProject(useStore.setState, 'proj-1', () => {});
    vi.runAllTimers();

    expect(useStore.getState().prismProjects[0]).toBe(project);
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('keeps only the latest DAL update per project within the debounce window', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const dal: DataAccessLayer = {
      projects: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update,
        delete: vi.fn(),
        saveTogether: vi.fn(),
      },
      ideas: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      portfolio: {
        get: vi.fn(),
        upsert: vi.fn(),
      },
      gateReviews: {
        record: vi.fn(async () => undefined),
        list: vi.fn(),
        listByProject: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      scenarios: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      objectives: {
        list: vi.fn(async () => []),
        get: vi.fn(async () => null),
        create: vi.fn(async (objective) => objective),
        update: vi.fn(async () => undefined),
        delete: vi.fn(async () => undefined),
      },
      scorecards: {
        list: vi.fn(async () => []),
        listByProject: vi.fn(async () => []),
        get: vi.fn(async () => null),
        create: vi.fn(async (scorecard) => scorecard),
        update: vi.fn(async () => undefined),
        delete: vi.fn(async () => undefined),
      },
      postLaunchReviews: {
        list: vi.fn(),
        listByProject: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      settings: {
        get: vi.fn(),
        set: vi.fn(),
      },
      replaceAll: vi.fn(),
    };
    setDAL(dal);

    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    persistPrismProjectUpdate(makeProject('proj-1', 'Draft A'));
    persistPrismProjectUpdate(makeProject('proj-1', 'Draft B'));
    persistPrismProjectUpdate(makeProject('proj-2', 'Draft C'));

    vi.advanceTimersByTime(749);
    expect(update).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    await Promise.resolve();

    expect(update).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledWith('proj-1', expect.objectContaining({ name: 'Draft B' }));
    expect(update).toHaveBeenCalledWith('proj-2', expect.objectContaining({ name: 'Draft C' }));
  });

  // A refused save said "Project updated", kept the unsaved value on screen,
  // and lost it on reload.
  describe('a refused save', () => {
    function refuseWith(error: unknown): void {
      setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update: vi.fn().mockRejectedValue(error) } });
    }

    function editAndSave(): Promise<boolean> {
      updateProject(useStore.setState, 'proj-1', (project) => {
        project.name = 'Renamed';
      });
      return flushQueuedPrismProjectWrites();
    }

    beforeEach(async () => {
      toast.error.mockReset();
      localStorage._store['prismos-prism-projects'] = JSON.stringify([makeProject('proj-1', 'Stored')]);
      setDAL(localStorageDAL);
      // The load notes the stored copies and sets how a refused save puts one back.
      await useStore.getState().loadPrismData();
    });

    it('puts the stored copy back and says the change was undone', async () => {
      refuseWith(new DalHttpError('DAL API error 500', 500));

      expect(await editAndSave()).toBe(false);

      expect(useStore.getState().prismProjects[0]).toMatchObject({ name: 'Stored' });
      expect(toast.error).toHaveBeenCalledWith('“Stored” could not be saved, so the change was undone.');
    });

    it('goes back to the last good save, not to the copy loaded before it', async () => {
      await editAndSave();
      refuseWith(new DalHttpError('DAL API error 500', 500));
      updateProject(useStore.setState, 'proj-1', (project) => {
        project.name = 'Refused';
      });

      expect(await flushQueuedPrismProjectWrites()).toBe(false);

      expect(useStore.getState().prismProjects[0]).toMatchObject({ name: 'Renamed' });
      expect(toast.error).toHaveBeenCalledWith('“Renamed” could not be saved, so the change was undone.');
    });

    it('names a refusal for the role', async () => {
      refuseWith(new DalHttpError('DAL API error 403', 403));

      await editAndSave();

      expect(toast.error).toHaveBeenCalledWith('Your role cannot change “Stored”, so the change was undone.');
    });

    it('offers to sign in when the session has ended', async () => {
      refuseWith(new DalHttpError('DAL API error 401', 401));

      await editAndSave();

      expect(toast.error).toHaveBeenCalledWith(
        'You were signed out, so “Stored” was not saved and the change was undone.',
        expect.objectContaining({ action: expect.objectContaining({ label: 'Sign in' }) }),
      );
    });

    it('shows the version someone else saved', async () => {
      const theirs = { ...makeProject('proj-1', 'Theirs'), updatedAt: '2026-12-14T09:00:00.000Z' };
      refuseWith(new DalHttpError('DAL API error 409', 409, theirs));

      await editAndSave();

      expect(useStore.getState().prismProjects[0]).toMatchObject({ name: 'Theirs', updatedAt: theirs.updatedAt });
      expect(toast.error).toHaveBeenCalledWith('Someone else changed “Theirs”, so your change was not saved. Their version is shown.');
    });

    // Olivia changed the Launch cost; Devon's Testing cost, on the same page, was refused and gone.
    describe('made while someone else changed another part of the project', () => {
      const stored = () => useStore.getState().prismProjects[0]!;
      /** The DAL refuses the first save over `theirs`, then takes the next. */
      function changedBy(theirs: PrismProject) {
        const update = vi.fn().mockRejectedValueOnce(new DalHttpError('DAL API error 409', 409, theirs)).mockResolvedValue(undefined);
        setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } });
        return update;
      }
      const theirVersion = (change: Partial<PrismProject>, financials: Partial<PrismProject['financials']> = {}): PrismProject =>
        settleProject({ ...stored(), ...change, financials: { ...stored().financials, ...financials } }, stored(), '2026-12-14T09:00:00.000Z');
      const save = (edit: (project: PrismProject) => void) => {
        updateProject(useStore.setState, 'proj-1', edit);
        return flushQueuedPrismProjectWrites();
      };

      it('is saved on top of theirs, with the results worked out from both', async () => {
        const update = changedBy(theirVersion({ risks: [risk('theirs')] }, { commercializationCost: 111 }));

        expect(
          await save((project) => {
            project.financials.validationCost = 222;
            project.risks = [risk('mine')];
          }),
        ).toBe(true);

        const both = { financials: { commercializationCost: 111, validationCost: 222 }, risks: [{ id: 'theirs' }, { id: 'mine' }] };
        expect(update).toHaveBeenCalledTimes(2);
        expect(update).toHaveBeenLastCalledWith('proj-1', expect.objectContaining({ financials: expect.objectContaining(both.financials) }));
        expect(stored()).toMatchObject(both);
        expect(stored().financials).toEqual(deriveFinancials(stored()));
        expect(toast.error).not.toHaveBeenCalled();
      });

      it('keeps the assumption each of us added', async () => {
        const assumption = (id: string) => ({ id, text: id, gate: 4, createdAt: '2026-12-01T00:00:00.000Z' });
        changedBy(theirVersion({ assumptions: [assumption('theirs')] }));
        expect(await save((project) => { project.assumptions = [assumption('mine')]; })).toBe(true);
        expect(stored().assumptions).toEqual([assumption('theirs'), assumption('mine')]);
        expect(toast.error).not.toHaveBeenCalled();
      });

      it("keeps a group estimate and a colleague's cost, made at the same time", async () => {
        const estimate: GroupEstimate = { id: 'g1', probability: 'pc', people: ['Ana', 'Ben'], rounds: [[0.4, 0.5]], before: 0.6, usedAt: '2026-12-25T10:00:00.000Z' };
        changedBy(theirVersion({}, { validationCost: 111 }));
        expect(
          await save((project) => {
            Object.assign(project.financials, { probabilityCommercialSuccess: 0.45, probabilitiesSetAt: estimate.usedAt, groupEstimates: [estimate] });
          }),
        ).toBe(true);
        expect(stored().financials).toMatchObject({ validationCost: 111, probabilityCommercialSuccess: 0.45, groupEstimates: [estimate] });
        expect(stored().financials).toEqual(deriveFinancials(stored()));
      });

      it('is no clash of scores when only their results were worked out again', async () => {
        await save((project) => { project.prismEvaluations = [evaluation('e1')]; });
        const derived = { ...evaluation('e1'), calculations: { ...evaluation('e1').calculations, scoredCriteria: 1 } };
        changedBy(theirVersion({ lead: 'Theirs', prismEvaluations: [derived] }));
        useStore.setState({ prismProjects: [{ ...stored(), prismEvaluations: [derived] }] });
        expect(await save((project) => { project.sponsor = 'Mine'; })).toBe(true);
        expect(stored()).toMatchObject({ lead: 'Theirs', sponsor: 'Mine', prismEvaluations: [derived] });
      });

      it('takes along the edits made meanwhile, and what was cleared stays cleared', async () => {
        await save((project) => { project.targetLaunchDate = '2027-05-01'; });
        const update = changedBy(theirVersion({ lead: 'Theirs' }));
        updateProject(useStore.setState, 'proj-1', (project) => { delete project.targetLaunchDate; });
        const saving = flushQueuedPrismProjectWrites();
        updateProject(useStore.setState, 'proj-1', (project) => { project.sponsor = 'A second later'; });

        expect(await saving).toBe(true);
        expect(update).toHaveBeenLastCalledWith('proj-1', expect.objectContaining({ lead: 'Theirs', sponsor: 'A second later' }));
        expect(stored()).not.toHaveProperty('targetLaunchDate');
      });

      it('is refused when it says why a project was killed that they brought back', async () => {
        await save((project) => { project.status = 'killed'; });
        const update = changedBy(theirVersion({ status: 'active' }));
        expect(await save((project) => { project.killReason = 'licensed-out'; })).toBe(false);
        expect(update).toHaveBeenCalledOnce();
        expect(stored().status).toBe('active');
        expect(stored()).not.toHaveProperty('killReason');
      });

      it.each<[string, Partial<PrismProject>, (project: PrismProject) => void]>([
        ['the same field', { name: 'Theirs' }, (project) => { project.name = 'Mine'; }],
        ['the PRISM scores on both sides', { prismEvaluations: [evaluation('theirs')] }, (project) => { project.prismEvaluations = [evaluation('mine')]; }],
        ['where the project stands', { stage: 'testing' }, (project) => { project.status = 'on-hold'; }],
      ])('is refused when both changed %s', async (_what, theirs, edit) => {
        const version = theirVersion(theirs);
        const update = changedBy(version);
        expect(await save(edit)).toBe(false);
        expect(update).toHaveBeenCalledOnce();
        expect(stored()).toMatchObject(theirs);
        expect(toast.error).toHaveBeenCalledWith(`Someone else changed “${version.name}”, so your change was not saved. Their version is shown.`);
      });

      it('is refused when both corrected one year of the cash flows, and keeps theirs once', async () => {
        const update = changedBy(theirVersion({}, { cashFlows: [{ year: 1, amount: 2 }] }));
        expect(await save((project) => { project.financials.cashFlows = [{ year: 1, amount: 3 }]; })).toBe(false);
        expect(update).toHaveBeenCalledOnce();
        expect(stored().financials.cashFlows).toEqual([{ year: 1, amount: 2 }]);
      });

      it('gives up when every try meets another change', async () => {
        const theirs = theirVersion({ lead: 'Theirs' });
        const update = vi.fn().mockRejectedValue(new DalHttpError('DAL API error 409', 409, theirs));
        setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } });
        expect(await save((project) => { project.sponsor = 'Mine'; })).toBe(false);
        expect(update).toHaveBeenCalledTimes(4);
        expect(stored()).toEqual(theirs);
        expect(toast.error).toHaveBeenCalledOnce();
      });

      it('is refused behind a gate decision that was: it holds the stage the decision moved', async () => {
        const theirs = theirVersion({ lead: 'Theirs' });
        const refused = new DalHttpError('DAL API error 409', 409, theirs);
        const update = vi.fn().mockRejectedValue(refused);
        setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } });
        const decided = saveProjectNow({ ...stored(), stage: 'testing', gateNumber: 4 }, () => Promise.reject(refused));
        updateProject(useStore.setState, 'proj-1', (project) => { project.sponsor = 'On top'; });

        expect(await Promise.all([decided, flushQueuedPrismProjectWrites()])).toEqual([false, false]);
        expect(update).toHaveBeenCalledOnce();
        expect(stored()).toMatchObject({ lead: 'Theirs', stage: theirs.stage });
        expect(stored().sponsor).not.toBe('On top');
      });
    });

    it('drops a later edit that built on the refused one', async () => {
      const update = vi.fn().mockRejectedValueOnce(new DalHttpError('DAL API error 500', 500)).mockResolvedValue(undefined);
      setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } });

      const saving = editAndSave();
      updateProject(useStore.setState, 'proj-1', (project) => {
        project.description = 'Built on the rename';
      });
      await saving;
      vi.advanceTimersByTime(750);
      await Promise.resolve();

      expect(update).toHaveBeenCalledTimes(1);
      expect(useStore.getState().prismProjects[0]).toMatchObject({ name: 'Stored', description: 'Description for Stored' });
    });

    // A slow server answered the first save with an error after taking the second, which holds both
    // changes: the screen went back to neither, and the next edit wrote that over the server's copy.
    it('leaves the answer to a later save on its way, which carries both changes', async () => {
      let fail = () => {};
      let store = () => {};
      const update = vi
        .fn()
        .mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = () => reject(new DalHttpError('DAL API error 500', 500)); }))
        .mockImplementationOnce(() => new Promise<void>((resolve) => { store = resolve; }));
      setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } });

      const first = editAndSave();
      updateProject(useStore.setState, 'proj-1', (project) => {
        project.description = 'Edited a second later';
      });
      const second = flushQueuedPrismProjectWrites();
      fail();
      await Promise.resolve();
      store();

      expect(await Promise.all([first, second])).toEqual([true, true]);
      expect(useStore.getState().prismProjects[0]).toMatchObject({ name: 'Renamed', description: 'Edited a second later' });
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('puts back the stored copy, once, when the later save fails too', async () => {
      refuseWith(new DalHttpError('DAL API error 500', 500));
      const first = editAndSave();
      updateProject(useStore.setState, 'proj-1', (project) => {
        project.description = 'Edited a second later';
      });

      expect(await Promise.all([first, flushQueuedPrismProjectWrites()])).toEqual([false, false]);
      expect(useStore.getState().prismProjects[0]).toMatchObject({ name: 'Stored', description: 'Description for Stored' });
      expect(toast.error).toHaveBeenCalledOnce();
    });

    it.each([
      [new StorageFullError(true, null), '“Stored” could not be saved, so the change was undone. This browser\'s storage is full. To make room, delete the copy under Previous Data in Settings, Data Management.'],
      [new StorageFullError(false, null), '“Stored” could not be saved, so the change was undone. This browser\'s storage is full.'],
      [new OutdatedPageError(), '“Stored” was not saved: a newer version of Pippin has saved your data. Reload this page to update it.'],
    ])('says what stands in the way: %s', async (error, message) => {
      refuseWith(error);
      await editAndSave();
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(message);
      expect(useStore.getState().prismProjects[0]).toMatchObject({ name: 'Stored' });
    });

    it('resolves true when every save went through', async () => {
      setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update: vi.fn().mockResolvedValue(undefined) } });

      expect(await editAndSave()).toBe(true);
      expect(toast.error).not.toHaveBeenCalled();
    });
  });

  describe('as the page closes', () => {
    const leaves = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

    beforeEach(async () => {
      localStorage._store['prismos-prism-projects'] = JSON.stringify([makeProject('proj-1')]);
      setDAL(localStorageDAL);
      await useStore.getState().loadPrismData();
    });
    afterEach(() => vi.unstubAllEnvs());

    // An amount saves when its field is left, and closing the page with the caret in it left it nowhere.
    it('a field that saves when it is left is left first, then the queue goes', () => {
      const input = document.body.appendChild(document.createElement('input'));
      input.addEventListener('blur', () => updateProject(useStore.setState, 'proj-1', (project) => { project.name = 'Typed last'; }));
      input.focus();

      window.dispatchEvent(new Event('pagehide'));
      input.remove();

      expect(JSON.parse(localStorage._store['prismos-prism-projects']!)).toMatchObject([{ name: 'Typed last' }]);
    });

    it("asks before leaving while a team's save has no answer, and sends what is still queued", async () => {
      vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
      let answer = () => {};
      const update = vi.fn(() => new Promise<void>((resolve) => { answer = resolve; }));
      setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } });
      expect(leaves()).toBe(true);

      updateProject(useStore.setState, 'proj-1', (project) => { project.name = 'Queued'; });
      expect(leaves()).toBe(false);
      expect(update).toHaveBeenCalledOnce();

      answer();
      await savesSettled();
      expect(leaves()).toBe(true);
    });

    it('never asks with the data in this browser, where a save is done at once', () => {
      updateProject(useStore.setState, 'proj-1', (project) => { project.name = 'Queued'; });
      expect(leaves()).toBe(true);
    });
  });
});
