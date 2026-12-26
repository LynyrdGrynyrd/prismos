/**
 * What must be true for a project to work, each statement tested by a named gate: the assumptions
 * checklist and the milestones of discovery-driven planning. An assumption is not a risk: it has no
 * likelihood or impact, no number rests on it, and it ends in an answer.
 *
 * @see McGrath, R.G. & MacMillan, I.C. (1995). "Discovery-Driven Planning." Harvard Business Review, 73(4), 44–54.
 */

import * as z from '@/shared/lib/zod';

export const ProjectAssumptionSchema = z.object({
  id: z.string(),
  /** What must be true. */
  text: z.string(),
  /** How the team finds out. */
  test: z.string().exactOptional(),
  /** Who has it tested. */
  owner: z.string().exactOptional(),
  /** It is tested by this gate. */
  gate: z.number().int().min(1).max(5),
  /** What the test showed; absent while it is untested. */
  result: z
    .object({
      /** Whether it held up; false: it proved wrong. */
      held: z.boolean(),
      note: z.string().exactOptional(),
      /** ISO 8601, when this answer was given. */
      at: z.string(),
    })
    .exactOptional(),
  /** ISO 8601. */
  createdAt: z.string(),
});
export type ProjectAssumption = z.output<typeof ProjectAssumptionSchema>;

/** What a person enters for an assumption; its id, date and answer come apart. */
export type AssumptionFields = Pick<ProjectAssumption, 'text' | 'test' | 'owner' | 'gate'>;

/** A new untested assumption, without its id: the caller makes one, as for a risk. */
export function newAssumption(fields: AssumptionFields, now: string): Omit<ProjectAssumption, 'id'> {
  return { ...fields, createdAt: now };
}

/** The assumption with its answer. A note added to the same answer keeps its date: the gate that saw the answer has seen it. */
export function withAnswer(assumption: ProjectAssumption, { held, note }: { held: boolean; note?: string }, now: string): ProjectAssumption {
  return { ...assumption, result: { held, ...(note ? { note } : {}), at: assumption.result?.held === held ? assumption.result.at : now } };
}

/** The assumption untested again. */
export function withoutAnswer({ result: _result, ...assumption }: ProjectAssumption): ProjectAssumption {
  return assumption;
}

/** Earliest gate first, then the older one. */
const byGate = (a: ProjectAssumption, b: ProjectAssumption) => a.gate - b.gate || a.createdAt.localeCompare(b.createdAt);

/** The assumptions with no answer yet, the earliest gate first. */
export function untestedAssumptions(assumptions: readonly ProjectAssumption[]): ProjectAssumption[] {
  return assumptions.filter(({ result }) => result === undefined).sort(byGate);
}

/** The assumptions with an answer, the earliest gate first. */
export function settledAssumptions(assumptions: readonly ProjectAssumption[]): ProjectAssumption[] {
  return assumptions.filter(({ result }) => result !== undefined).sort(byGate);
}

/** The untested ones that should have an answer by `gate`: an earlier gate's count too, whatever became of that gate. */
export function assumptionsDue(project: { assumptions?: readonly ProjectAssumption[] }, gate: number): ProjectAssumption[] {
  return untestedAssumptions(project.assumptions ?? []).filter((assumption) => assumption.gate <= gate);
}
