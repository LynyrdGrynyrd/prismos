# Idea Review Workflow Plan v1.0

> Make "Start Review" open a review dialog where reviewers can edit, annotate, score, and decide on ideas.

## Current State

- "Start Review" just flips status from `submitted` → `under-review` (one-line status change)
- IdeaModel already has fields for: `score`, `reviewNotes`, `reviewedAt`, `reviewedBy`, `tags` — all unused in UI
- "Promote to Project" and "Decline" work but have no context (no notes, no reason capture)

## What to Build

### IdeaReviewDialog (~150 LOC, sonnet)

**File:** `components/ideas/IdeaReviewDialog.tsx`

A Dialog/Drawer that opens when "Start Review" is clicked. Contains:

1. **Idea Summary (read-only top):** Title, description, submitted by, date, tags
2. **Edit Section:** Title and description are editable (textarea) — reviewer can refine the idea
3. **Reviewer Name:** Text input, persisted to localStorage key `prismos-reviewer-name` for pre-population
4. **Score:** Discrete 0-10 button group (per CLAUDE.md — NO sliders/number inputs) with anchors "0 = Not viable" / "10 = Exceptional"
5. **Reviewer Notes:** Textarea for feedback/comments
6. **Tags:** Editable tag pills (add/remove)
7. **Decision buttons at bottom (visual hierarchy: ghost Save, primary Promote, destructive Decline):**
   - "Save Draft" — saves edits + score + notes, keeps status `under-review`
   - "Promote to Project" — saves everything + creates PrismProject + status `promoted`. Soft warning if score not set: "Score recommended before promoting"
   - "Decline" — saves notes + status `declined`, requires decline reason (inline field appears on click)
8. **Validation:** Description cannot be empty after editing (Zod check before save)

**UX flow:**
- Click "Start Review" → dialog opens with idea data pre-populated
- Reviewer edits, scores, adds notes
- Clicks one of 3 action buttons
- Dialog closes, toast confirms action
- For "under-review" ideas, clicking the idea card reopens the same dialog (continue reviewing)

### Decline Reason Capture (~30 LOC, haiku)

When "Decline" is clicked inside the dialog, show an inline field: "Reason for declining (required)" — populates `declineReason` on the IdeaModel. Already in the type, just needs UI.

### Promote with Context (~20 LOC, haiku)

When "Promote to Project" is clicked, pre-fill the new PrismProject with:
- `name` from idea title
- `description` from idea description (potentially edited by reviewer)
- `canvas.productDescription` from idea description
- `tags` from idea tags

## Execution

| Task | File | Model | LOC |
|-|-|-|-|
| 1 | `components/ideas/IdeaReviewDialog.tsx` | sonnet | ~210 |
| 2 | `components/ideas/IdeasPageContent.tsx` (wire dialog + card click) | sonnet | ~30 modified |
| **Total** | | | **~240** |

Single agent, sequential (both touch ideas components). One build gate after.
