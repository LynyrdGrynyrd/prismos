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
import type { ReplaceAllSnapshot } from './replace-all-snapshot';

export interface DataAccessLayer {
  projects: {
    list(): Promise<PrismProject[]>;
    get(id: string): Promise<PrismProject | null>;
    create(project: PrismProject): Promise<PrismProject>;
    update(id: string, project: PrismProject): Promise<void>;
    delete(id: string): Promise<void>;
    bulkCreate(projects: PrismProject[]): Promise<void>;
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
    create(review: GateReviewRecord): Promise<GateReviewRecord>;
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
  /** One scorecard per project, kind and gate (S-09); a second for the same three is refused. */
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
  /** Replace every shared entity, all or nothing. Call it through composition/data/replace-all.ts. */
  replaceAll(snapshot: ReplaceAllSnapshot): Promise<void>;
}
