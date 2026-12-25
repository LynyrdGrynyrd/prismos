import { ReviewDraftSchema } from '@/modules/gates/model/review-draft';
import { GATE_DRAFTS_KEY } from '@/platform/storage/client-storage';
import * as z from '@/shared/lib/zod';

const KeptDraftSchema = z.object({
  gate: z.number(),
  /** The project's latest decision when the review was begun, null for none: a later one makes the draft out of date. */
  after: z.string().nullable(),
  /** The form as it opened: what still reads so, the app filled in. */
  opened: ReviewDraftSchema,
  draft: ReviewDraftSchema,
});
export type KeptDraft = z.output<typeof KeptDraftSchema>;

/** Whose draft of which project. In DB mode each member of a shared browser has their own. */
export interface DraftKey {
  projectId: string;
  member: string | null;
}

const keyOf = ({ projectId, member }: DraftKey) => (member === null ? projectId : `${member}/${projectId}`);

function readAll(): Record<string, unknown> {
  try {
    const stored = z.record(z.string(), z.unknown()).safeParse(JSON.parse(window.localStorage.getItem(GATE_DRAFTS_KEY) ?? '{}'));
    return stored.success ? stored.data : {};
  } catch {
    return {}; // Not JSON, or storage is blocked: there is no draft to open.
  }
}

/** The gate review this browser holds for the project, if it is still of this gate and nobody has decided since. */
export function keptDraft(key: DraftKey, gate: number, after: string | null): KeptDraft | null {
  const { data } = KeptDraftSchema.safeParse(readAll()[keyOf(key)]);
  return data?.gate === gate && data.after === after ? data : null;
}

/** Keeps a review until it is recorded, or with null drops it. The page asks before it closes either way, so a full storage loses nothing unasked. */
export function keepDraft(key: DraftKey, kept: KeptDraft | null): void {
  const { [keyOf(key)]: before, ...others } = readAll();
  if (kept === null && before === undefined) return;
  try {
    window.localStorage.setItem(GATE_DRAFTS_KEY, JSON.stringify(kept === null ? others : { ...others, [keyOf(key)]: kept }));
  } catch (error) {
    console.error('The draft of this gate review could not be kept.', error);
  }
}
