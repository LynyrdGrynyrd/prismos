# Project Editability Plan v3.0 MVP

> Make project detail pages fully editable. Edit-mode toggle. ~400 LOC.
> Cut from 720 LOC / 51 amendments down to what impresses Cooper.

---

## What Stayed (Cooper-impressive)

- Edit mode toggle with Save/Cancel
- Stage↔gate auto-linking
- Recycle decision (Cooper's term)
- Discontinue/Complete with soft-delete timestamps
- Delete with name-match confirmation
- Status workflow buttons with AlertDialog
- Zod safeParse on save with toast
- Distinct microcopy per action
- Visual treatments (amber tint, destructive zone, segmented pills)

## What Was Cut (review-committee padding)

- SessionStorage auto-draft, write-through localStorage revert, custom router navigation guard, AlertDialog lazy-load, mobile sticky footer, Unicode NFC, useForm Omit gymnastics, useFieldArray (simple onChange instead), formatZodError helper (show first error), TRL recycle warning, type predicate guard (fallback ?? 1 sufficient)

---

## Tasks

### Task 1: StageGateLinker + schema fields (haiku, ~40 LOC)

**File:** `lib/stage-gate-linker.ts` (create)

```typescript
const STAGE_TO_GATE: Record<StageGateStage, number> = {
  'discovery': 1, 'scoping': 2, 'business-case': 3,
  'development': 3, 'testing': 4, 'launch': 5, 'post-launch': 5,
};
const STAGE_LABELS: Record<StageGateStage, string> = {
  'discovery': 'Discovery', 'scoping': 'Scoping', 'business-case': 'Business Case',
  'development': 'Development', 'testing': 'Testing', 'launch': 'Launch', 'post-launch': 'Post-Launch',
};
export function getGateForStage(stage: StageGateStage): number { return STAGE_TO_GATE[stage]; }
export function getStageLabel(stage: StageGateStage): string { return STAGE_LABELS[stage]; }
```

**Also:** Add `killedAt`, `completedAt`, `stageChangedAt` as `z.string().optional()` to `PrismProjectSchema` in `types/prism-project.ts`.

### Task 2: ProjectStatusActions (sonnet, ~120 LOC)

**File:** `components/pipeline/ProjectStatusActions.tsx` (create)

**Microcopy:**
- "Kill Project" → **"Discontinue"**
- "Recycle" with tooltip: "Return to an earlier stage (Cooper's Recycle decision)"

**Status action table:**

| Current | Actions |
|-|-|
| active | Put On Hold, Raise Red Flag, Discontinue, Mark Complete, Recycle |
| on-hold | Reactivate, Discontinue |
| red-flag | Reactivate, Discontinue, Mark Complete |
| killed | Restore (30 days) |
| completed | Reopen |

- Discontinue/Complete: `AlertDialog` with distinct messages
  - Discontinue: "This project will be discontinued. You can restore it within 30 days."
  - Complete: "This marks the project as successfully completed. You can reopen it if needed."
- Discontinue sets `status: 'killed'` + `killedAt` timestamp via `updatePrismProject` (NOT `deletePrismProject`)
- Complete sets `status: 'completed'` + `completedAt` timestamp
- Recycle: Select dialog showing earlier stages, updates stage + gate (auto-linked) + `status: 'active'`
- Restore: checks 30-day window from `killedAt`, sets `status: 'active'`, clears timestamp
- **Visual:** segmented pill group for main actions, Recycle isolated with `RotateCcw` icon

**Props:** `project: PrismProject, onUpdate: (patch: Partial<PrismProject>) => void`

### Task 3: TeamMemberEditor (haiku, ~70 LOC)

**File:** `components/pipeline/TeamMemberEditor.tsx` (create)

- Rows: Name + Role + Allocation % + Remove button
- Type is `PrismTeamMember` (4 fields: `id`, `name`, `role`, `allocationPercent`)
- "Add Member" button appends blank row
- Empty state: "No team members added yet"
- **Visual:** mini-card rows `bg-muted/40 rounded-lg px-3 py-2 grid grid-cols-[1fr_1fr_80px_auto] gap-2`
- Simple `onChange` prop (no useFieldArray complexity)

### Task 4: ProjectDetailView edit mode (sonnet, ~200 LOC)

**File:** `components/pipeline/ProjectDetailView.tsx` (modify)

**Edit mode toggle:**
- `isEditing` state + `useForm` pre-populated via `form.reset(project)`
- "Edit" ghost button in header → `isEditing(true)`
- aria-live region: "Edit mode active" / "Edit mode exited"
- `window.addEventListener('beforeunload', handler)` when `formState.isDirty` — with cleanup
- Save: merge form values into project, `PrismProjectSchema.safeParse` on merged result, toast first error on failure, call `updatePrismProject` on success
- Cancel: `form.reset()` + exit edit mode

**Edit field layout (same grid as read mode):**
- **Amber tint on editable areas:** `bg-amber-50/20 ring-1 ring-amber-200/50 rounded-md px-3 py-2 dark:bg-amber-950/10 dark:ring-amber-800/30`
- Row 1: Name (`Input`, placeholder "e.g., Next-Gen Thermal Interface") + Description (`Textarea`)
- Row 2: Stage (`Select` from enum, auto-updates gate via `getGateForStage`) + Gate (read-only derived) + `ProjectStatusActions` + Innovation Type (`Select`)
- Row 3: TRL (`Select` 1-9, label "TRL (Technology Readiness Level, 1-9)") + Process Track (`Select`) + Project Track (`Select`)
- Row 4: Sponsor (`Input`) + Lead (`Input`)
- Row 5: `TeamMemberEditor`
- **Destructive zone:** `bg-red-50/40 border border-red-200/60 rounded-lg p-4 mt-6 dark:bg-red-950/20`
  - Delete button (destructive outline)
  - AlertDialog: `<Label>Type "{project.name}" to confirm</Label>` + input (trimmed comparison, case-sensitive)
  - On confirm: try/catch `deletePrismProject(id)` → redirect on success, toast on failure

**Save/Cancel styling:** Save = `bg-[#1e3a5f] text-white`. Cancel = `variant="ghost"`.

**Stage change audit:** sets `stageChangedAt` alongside new stage value.

**Deep-merge safety:** The edit form only modifies top-level project fields (name, description, stage, gate, status, TRL, type, variant, track, sponsor, lead, teamMembers). Financials and evaluations are edited on separate pages. No nested object merge risk.

---

## Execution

```
Group 1 (parallel): [Task 1 StageGateLinker+schema] [Task 2 StatusActions] [Task 3 TeamMemberEditor]
    |
Group 2 (sequential): [Task 4 DetailView edit mode — imports all Group 1]
    |
=== BUILD GATE ===
```

## Budget

| Model | Task | LOC |
|-|-|-|
| haiku | Task 1 (linker + schema) | ~40 |
| sonnet | Task 2 (StatusActions) | ~120 |
| haiku | Task 3 (TeamMemberEditor) | ~70 |
| sonnet | Task 4 (DetailView edit) | ~200 |
| **Total** | | **~430** |
