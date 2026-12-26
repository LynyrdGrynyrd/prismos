/**
 * Data Access Layer interface for PrismOS.
 * Three implementations: dal-client.ts (localStorage), dal-api.ts (API proxy), dal-server.ts (Drizzle).
 */

import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import type { Objective } from '@/modules/strategy/model/objectives';
import type { ScorecardRecord } from '@/modules/strategy/model/scorecards';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import type { UserRole } from '@/platform/auth/permissions';
import type { PreviousData, PreviousUpdate } from './previous-data';
import type { ProjectWrite } from './project-write';
import type { ReplaceAllSnapshot } from './replace-all-snapshot';
import type { SharedData } from './shared-data';

/** Each kind's version as the server holds it (`ServerDAL.versions`), and who asked. */
export interface TeamVersions {
  viewer: { id: string; name: string; role: UserRole };
  versions: Record<SharedData, string>;
}

/** A kind's records as the server answered. `shown` notes them as what the page holds; a page that drops them never calls it. */
export interface TeamRead<T = unknown> {
  value: T;
  shown: () => void;
}

/** An `update` of a record that isn't stored fails (DalHttpError 404); a `delete` of one is done already. */
export interface DataAccessLayer {
  projects: {
    list(): Promise<PrismProject[]>;
    get(id: string): Promise<PrismProject | null>;
    create(project: PrismProject): Promise<PrismProject>;
    update(id: string, project: PrismProject): Promise<void>;
    delete(id: string): Promise<void>;
    /**
     * Stores several projects, all or none: a 409 or a 404 when one is no longer the copy its write was
     * made from, or one to remove has reviews, scorecards or a scenario. The localStorage adapter stores
     * `previous` for Undo in the same write, or with null drops the copy kept now; without it that copy stays.
     */
    saveTogether(writes: readonly ProjectWrite[], previous?: PreviousUpdate | null): Promise<void>;
  };
  ideas: {
    list(): Promise<IdeaModel[]>;
    get(id: string): Promise<IdeaModel | null>;
    create(idea: IdeaModel): Promise<IdeaModel>;
    update(id: string, idea: IdeaModel): Promise<void>;
    delete(id: string): Promise<void>;
  };
  gateReviews: {
    list(): Promise<GateReviewRecord[]>;
    listByProject(projectId: string): Promise<GateReviewRecord[]>;
    get(id: string): Promise<GateReviewRecord | null>;
    /** Stores a review alone, as imports and the browser-to-database copy do. A decision goes through `record`. */
    create(review: GateReviewRecord): Promise<GateReviewRecord>;
    /** Stores a gate decision: the review and the project it moved, both or neither. */
    record(review: GateReviewRecord, project: PrismProject): Promise<void>;
    update(id: string, review: GateReviewRecord): Promise<void>;
    delete(id: string): Promise<void>;
  };
  scenarios: {
    list(): Promise<Scenario[]>;
    get(id: string): Promise<Scenario | null>;
    create(scenario: Scenario): Promise<Scenario>;
    update(id: string, scenario: Scenario): Promise<void>;
    delete(id: string): Promise<void>;
  };
  postLaunchReviews: {
    list(): Promise<PostLaunchReview[]>;
    listByProject(projectId: string): Promise<PostLaunchReview[]>;
    get(id: string): Promise<PostLaunchReview | null>;
    create(review: PostLaunchReview): Promise<PostLaunchReview>;
    update(id: string, review: PostLaunchReview): Promise<void>;
    delete(id: string): Promise<void>;
  };
  objectives: {
    list(): Promise<Objective[]>;
    get(id: string): Promise<Objective | null>;
    create(objective: Objective): Promise<Objective>;
    update(id: string, objective: Objective): Promise<void>;
    delete(id: string): Promise<void>;
  };
  /** One scorecard per project, kind and gate; a second for the same three is refused. */
  scorecards: {
    list(): Promise<ScorecardRecord[]>;
    listByProject(projectId: string): Promise<ScorecardRecord[]>;
    get(id: string): Promise<ScorecardRecord | null>;
    create(scorecard: ScorecardRecord): Promise<ScorecardRecord>;
    update(id: string, scorecard: ScorecardRecord): Promise<void>;
    delete(id: string): Promise<void>;
  };
  portfolio: {
    get(): Promise<Portfolio | null>;
    upsert(portfolio: Portfolio): Promise<void>;
  };
  settings: {
    get(key: string): Promise<unknown>;
    set(key: string, value: unknown): Promise<void>;
  };
  /**
   * Replace every shared entity, all or nothing. Call it through composition/data/replace-all.ts.
   * The localStorage adapter stores `previous` (what is replaced) in the same write, or drops the
   * copy an earlier replace left; in DB mode `previousDataReplaced` keeps it, and the adapters ignore it.
   * There `readAt` is `TeamVersions.versions` as JSON, from before `previous` was read: a 409 when
   * anything has been stored since.
   */
  replaceAll(snapshot: ReplaceAllSnapshot, previous?: PreviousData, readAt?: string): Promise<void>;
  /** DB mode: how an open page finds what colleagues stored. localStorage mode hears its other tabs (`watchSharedData`). */
  team?: {
    versions(): Promise<TeamVersions>;
    read(kind: SharedData): Promise<TeamRead>;
  };
}
