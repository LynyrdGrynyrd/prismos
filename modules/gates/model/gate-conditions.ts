import { qualificationStepStatus, type CustomerQualification, type PrismProject } from '@/modules/projects/model';
import { byRecorded, type GateCondition, type GateReviewRecord } from './gate-review';

export type ConditionStatus = 'met' | 'open' | 'overdue';

/** The customer whose stage meets a linked condition, while the project still has that customer. */
export function linkedCustomer(
  condition: GateCondition,
  project: Pick<PrismProject, 'customerQualifications'>,
): CustomerQualification | undefined {
  const link = condition.qualificationLink;
  return link && project.customerQualifications?.find((q) => q.id === link.customerQualificationId);
}

/**
 * Met once marked met, or, when linked, once the customer has reached the stage (reached, not
 * skipped: G-15). Otherwise overdue after its due date, open until then. A link to a customer the
 * project no longer has goes by the due date.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (the risk "that the condition is never
 *   met and the project continues unchecked").
 */
export function conditionStatus(
  condition: GateCondition,
  project: Pick<PrismProject, 'customerQualifications'>,
  today: string,
): ConditionStatus {
  const customer = linkedCustomer(condition, project);
  const link = condition.qualificationLink;
  if (condition.metAt !== undefined || (link && customer && qualificationStepStatus(customer, link.stage) === 'reached')) {
    return 'met';
  }
  return condition.dueDate < today ? 'overdue' : 'open';
}

/**
 * A project's conditions, each from the latest review holding it (a condition restated at a later
 * gate keeps its id), in the order they were first set.
 */
export function projectConditions(
  reviews: readonly GateReviewRecord[],
  projectId: string,
): { condition: GateCondition; review: GateReviewRecord }[] {
  const byId = new Map<string, { condition: GateCondition; review: GateReviewRecord }>();
  for (const review of reviews
    .filter((r) => r.projectId === projectId)
    .toSorted(byRecorded)) {
    for (const condition of review.conditions ?? []) byId.set(condition.id, { condition, review });
  }
  return [...byId.values()];
}

/** A condition with the review that holds it now and where it stands. */
export interface HeldCondition {
  condition: GateCondition;
  review: GateReviewRecord;
  status: ConditionStatus;
}

/** The project's conditions (`projectConditions`), each with its status on `today` (YYYY-MM-DD). */
export function heldConditions(reviews: readonly GateReviewRecord[], project: PrismProject, today: string): HeldCondition[] {
  return projectConditions(reviews, project.id).map((entry) => ({ ...entry, status: conditionStatus(entry.condition, project, today) }));
}
