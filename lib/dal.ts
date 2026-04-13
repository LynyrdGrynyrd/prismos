/**
 * Data Access Layer interface for PrismOS.
 * Three implementations: dal-client.ts (localStorage), dal-api.ts (API proxy), dal-server.ts (Drizzle).
 * Inspired by repo/types.ts Repository pattern but independent — legacy repo is untouched.
 */

import type { PrismProject } from '@/types/prism-project';
import type { IdeaModel } from '@/types/idea-model';
import type { Portfolio } from '@/types/prism-portfolio';
import type { GateReviewRecord } from '@/types/gate-review';
import type { Scenario } from '@/types/scenario';
import type { PostLaunchReview } from '@/types/post-launch-review';

export interface DataAccessLayer {
  projects: {
    list(): Promise<PrismProject[]>;
    get(id: string): Promise<PrismProject | null>;
    create(project: PrismProject): Promise<PrismProject>;
    update(id: string, project: Partial<PrismProject>): Promise<void>;
    delete(id: string): Promise<void>;
    bulkCreate(projects: PrismProject[]): Promise<void>;
  };
  ideas: {
    list(): Promise<IdeaModel[]>;
    get(id: string): Promise<IdeaModel | null>;
    create(idea: IdeaModel): Promise<IdeaModel>;
    update(id: string, idea: Partial<IdeaModel>): Promise<void>;
    delete(id: string): Promise<void>;
  };
  gateReviews: {
    list(): Promise<GateReviewRecord[]>;
    listByProject(projectId: string): Promise<GateReviewRecord[]>;
    get(id: string): Promise<GateReviewRecord | null>;
    create(review: GateReviewRecord): Promise<GateReviewRecord>;
    update(id: string, review: Partial<GateReviewRecord>): Promise<void>;
    delete(id: string): Promise<void>;
  };
  scenarios: {
    list(): Promise<Scenario[]>;
    get(id: string): Promise<Scenario | null>;
    create(scenario: Scenario): Promise<Scenario>;
    update(id: string, scenario: Partial<Scenario>): Promise<void>;
    delete(id: string): Promise<void>;
  };
  postLaunchReviews: {
    list(): Promise<PostLaunchReview[]>;
    listByProject(projectId: string): Promise<PostLaunchReview[]>;
    get(id: string): Promise<PostLaunchReview | null>;
    create(review: PostLaunchReview): Promise<PostLaunchReview>;
    update(id: string, review: Partial<PostLaunchReview>): Promise<void>;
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
}

// ---------------------------------------------------------------------------
// Singleton provider
// ---------------------------------------------------------------------------

let _dal: DataAccessLayer | null = null;

export function getDAL(): DataAccessLayer {
  if (!_dal) throw new Error('DAL not initialized. Call setDALInstance() first.');
  return _dal;
}

export function setDALInstance(dal: DataAccessLayer): void {
  _dal = dal;
}
