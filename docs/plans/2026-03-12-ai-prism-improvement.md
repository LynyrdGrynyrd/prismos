> **Historical plan.** Tech references below (Clerk, Turso, `src/` paths)
> reflect the original architecture. See phase4-plan.md for the current
> stack (Better Auth, Drizzle/libsql, repo-root layout).

# AI-PRISM Improvement Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix correctness bugs, eliminate type safety holes, clean up architecture, then add AI integration to replace the manual clipboard workflow.

**Architecture:** Three phases — (1) quick fixes with no behavior change, (2) architecture cleanup to eliminate duplication and data hazards, (3) feature expansion. Each phase is independently shippable.

**Tech Stack:** React 19, TypeScript, Vite, Zustand + Immer, Tailwind CSS, Radix UI (shadcn/ui), Recharts, Zod, Sonner

---

## Phase 1: Quick Wins & Bug Fixes

These are isolated changes with no API surface changes. Zero risk of regression.

---

### Task 1: Remove `next-themes` dead dependency

**Files:**
- Modify: `package.json`

**Step 1: Remove the dependency**

```bash
cd C:/Users/jswanson/dyad-apps/AI-PRISM
npm uninstall next-themes
```

**Step 2: Verify build still passes**

```bash
npm run build
```
Expected: Build completes with no errors. Bundle size slightly smaller.

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: remove unused next-themes dependency"
```

---

### Task 2: Fix `as Project` type cast masking schema drift

**Files:**
- Modify: `src/store/useProjectStore.ts:25`

**Context:** `ProjectSchema.safeParse` returns `result.data` as `z.infer<typeof ProjectSchema>`. The `as Project` cast silences TypeScript if `types.ts` and `schemas.ts` ever diverge.

**Step 1: Remove the cast**

Find this line (~line 25):
```typescript
return result.data as Project;
```

Change to:
```typescript
return result.data;
```

**Step 2: Verify TypeScript is happy**

```bash
npm run build
```
Expected: No type errors. If there IS a type error, it means `schemas.ts` and `types.ts` have already drifted — fix the schema to match the type.

**Step 3: Commit**

```bash
git add src/store/useProjectStore.ts
git commit -m "fix: remove unsafe type cast in localStorage deserialization"
```

---

### Task 3: Remove redundant `TooltipProvider` wrappers

**Files:**
- Modify: `src/components/Dashboard.tsx:38-47`
- Modify: `src/components/IndividualScorecard.tsx:18`

**Context:** `App.tsx` already wraps the whole tree in `<TooltipProvider>`. Inner providers are redundant.

**Step 1: In `Dashboard.tsx`, remove the nested TooltipProvider**

Find the `<TooltipProvider>` wrapper around the ECV tooltip and remove it, keeping only the `<Tooltip>`, `<TooltipTrigger>`, and `<TooltipContent>` children.

**Step 2: In `IndividualScorecard.tsx`, do the same**

Remove any `<TooltipProvider>` wrapper that is not `App.tsx`.

**Step 3: Verify UI still works**

```bash
npm run dev
```
Open browser, hover over ECV card tooltip and any scorecard tooltips. Confirm they still appear.

**Step 4: Commit**

```bash
git add src/components/Dashboard.tsx src/components/IndividualScorecard.tsx
git commit -m "fix: remove redundant TooltipProvider wrappers"
```

---

### Task 4: Add weight sum invariant check

**Files:**
- Modify: `src/utils.ts`

**Context:** `calculateAllForScenario` assumes `PRISM_CRITERIA` weights sum to exactly 10. If a future edit breaks this, `Ps` and `ECV` will silently produce wrong values.

**Step 1: Add an assertion at the top of `calculateAllForScenario`**

```typescript
// At top of calculateAllForScenario function body:
const weightSum = PRISM_CRITERIA.reduce((sum, c) => sum + c.weight, 0);
if (Math.abs(weightSum - 10) > 0.001) {
  throw new Error(`PRISM_CRITERIA weights must sum to 10, got ${weightSum.toFixed(4)}`);
}
```

**Step 2: Run dev server and verify no error is thrown**

```bash
npm run dev
```
Expected: App loads normally (current weights sum to 10.0).

**Step 3: Commit**

```bash
git add src/utils.ts
git commit -m "fix: add runtime assertion that PRISM criterion weights sum to 10"
```

---

### Task 5: Add displayName to anonymous memo'd components

**Files:**
- Modify: `src/components/IndividualScorecard.tsx`
- Modify: `src/components/GroupScorecard.tsx`
- Modify: `src/components/Financials.tsx`

**Context:** `memo(({ ... }: any) => ...)` produces `Anonymous` in React DevTools, making debugging painful.

**Step 1: After each `const Foo = memo(...)` declaration, add a displayName**

In `IndividualScorecard.tsx`:
```typescript
SubFactorRow.displayName = 'SubFactorRow';
```

In `GroupScorecard.tsx`:
```typescript
GroupSubFactorRow.displayName = 'GroupSubFactorRow';
```

In `Financials.tsx`:
```typescript
CashFlowRow.displayName = 'CashFlowRow';
FormattedNumberInput.displayName = 'FormattedNumberInput';
```

**Step 2: Verify build passes**

```bash
npm run build
```

**Step 3: Commit**

```bash
git add src/components/IndividualScorecard.tsx src/components/GroupScorecard.tsx src/components/Financials.tsx
git commit -m "fix: add displayName to memo'd components for React DevTools"
```

---

### Task 6: Stabilize `CashFlowRow` keys with a stable id field

**Files:**
- Modify: `src/types.ts`
- Modify: `src/utils.ts` (getNewProject / initial cash flow creation)
- Modify: `src/store/useProjectStore.ts` (addCashFlow action if present)
- Modify: `src/components/Financials.tsx:192`

**Context:** Keys based on `${cf.year}-${idx}` cause all rows after a deleted row to remount, losing in-progress input. `CashFlow` needs a stable `id`.

**Step 1: Add `id` field to `CashFlow` type**

In `src/types.ts`, find the `CashFlow` type and add:
```typescript
export interface CashFlow {
  id: string; // add this
  year: number;
  value: number;
}
```

**Step 2: Update `CashFlow` schema in `src/schemas.ts`**

```typescript
z.object({
  id: z.string(),
  year: z.number(),
  value: z.number(),
})
```

**Step 3: Update initial data in `src/utils.ts`**

Wherever default `CashFlow` objects are created, add `id: crypto.randomUUID()`.

**Step 4: Update the add-cash-flow action in the store**

When a new `CashFlow` row is pushed, add `id: crypto.randomUUID()`.

**Step 5: Update the key in `Financials.tsx`**

```tsx
// Before:
key={`${cf.year}-${idx}`}
// After:
key={cf.id}
```

**Step 6: Verify in browser**

```bash
npm run dev
```
Add several cash flow rows, delete a middle one, confirm no rows lose their values.

**Step 7: Commit**

```bash
git add src/types.ts src/schemas.ts src/utils.ts src/store/useProjectStore.ts src/components/Financials.tsx
git commit -m "fix: add stable id to CashFlow to prevent key-based remount on delete"
```

---

## Phase 2: Architecture Cleanup

These changes touch the store and component interfaces. Each task is self-contained.

---

### Task 7: Type-safe props on memoized components (replace `any`)

**Files:**
- Modify: `src/components/IndividualScorecard.tsx`
- Modify: `src/components/GroupScorecard.tsx`
- Modify: `src/components/Financials.tsx`

**Context:** `SubFactorRow`, `GroupSubFactorRow`, `CashFlowRow`, and `FormattedNumberInput` all use `any` for props. The `memo` custom comparator in `GroupScorecard.tsx` also types its args as `any`, meaning a typo in a field name would silently break memoization.

**Step 1: Define prop interfaces for each component**

In `IndividualScorecard.tsx`, before `SubFactorRow`:
```typescript
interface SubFactorRowProps {
  sf: SubFactor;
  scoreValue: number;
  updateActiveScenario: (recipe: (draft: Scenario) => void) => void;
}
```
Replace `any` with `SubFactorRowProps`. Do the same pattern for the other three components — look at what each component actually uses and define a minimal interface.

**Step 2: Fix the GroupScorecard memo comparator**

```typescript
// Before:
const areEqual = (prev: any, next: any) => ...
// After:
const areEqual = (prev: GroupSubFactorRowProps, next: GroupSubFactorRowProps) => ...
```

**Step 3: Build to surface any mismatches**

```bash
npm run build
```
Fix any type errors the compiler surfaces — these are real bugs being caught.

**Step 4: Commit**

```bash
git add src/components/IndividualScorecard.tsx src/components/GroupScorecard.tsx src/components/Financials.tsx
git commit -m "fix: replace any props with typed interfaces on memoized components"
```

---

### Task 8: Standardize `useActiveScenario` across all components

**Files:**
- Modify: `src/components/Dashboard.tsx`
- Modify: `src/components/Scorecard.tsx`
- Modify: `src/components/IndividualScorecard.tsx`
- Modify: `src/components/GroupScorecard.tsx`
- Modify: `src/components/Financials.tsx`
- Modify: `src/components/CriteriaProfile.tsx`

**Context:** The selector `state.project.scenarios.find(s => s.scenarioId === state.project.activeScenarioId) || state.project.scenarios[0]` is duplicated verbatim in 6 components. `useActiveScenario` already exists in the store but is only used in `AiPromptTab`.

**Step 1: Verify `useActiveScenario` export in store**

Open `src/store/useProjectStore.ts` and confirm this hook is exported. It should look like:
```typescript
export const useActiveScenario = () =>
  useProjectStore(state =>
    state.project.scenarios.find(s => s.scenarioId === state.project.activeScenarioId) ||
    state.project.scenarios[0]
  );
```
If it's not exported or doesn't exist, add it.

**Step 2: In each of the 6 components, replace inline selector**

For each file listed above, find the `useProjectStore` call that does the `.find(...)` pattern and replace the whole selector with:
```typescript
const activeScenario = useActiveScenario();
```
Import `useActiveScenario` from `'../store/useProjectStore'`.

Remove any leftover unused `useProjectStore` import if the component no longer needs it for anything else.

**Step 3: Verify in browser**

```bash
npm run dev
```
Switch between scenarios. Confirm all panels update correctly.

**Step 4: Commit**

```bash
git add src/components/Dashboard.tsx src/components/Scorecard.tsx src/components/IndividualScorecard.tsx src/components/GroupScorecard.tsx src/components/Financials.tsx src/components/CriteriaProfile.tsx src/store/useProjectStore.ts
git commit -m "refactor: standardize useActiveScenario hook across all components"
```

---

### Task 9: Move theme state to Zustand store

**Files:**
- Modify: `src/store/useProjectStore.ts`
- Modify: `src/App.tsx`
- Modify: `src/components/Header.tsx`
- Modify: `src/components/CriteriaProfile.tsx`

**Context:** `theme` is `useState` in `App.tsx` and prop-drilled to `Header` and `CriteriaProfile`. Moving it to the store eliminates the props and makes any future component able to consume theme without prop drilling.

**Step 1: Add theme state to the Zustand store**

In `useProjectStore.ts`, add to state:
```typescript
theme: 'light' | 'dark';
```

Add an action:
```typescript
toggleTheme: () => void;
```

Implement:
```typescript
toggleTheme: () => set(state => {
  const next = state.theme === 'light' ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', next === 'dark');
  localStorage.setItem('theme', next);
  return { theme: next };
}),
```

Initialize in `getInitialState()` (or inline in `create`):
```typescript
theme: (localStorage.getItem('theme') as 'light' | 'dark') || 'light',
```

**Step 2: Remove theme from `App.tsx`**

Delete the `useState` for theme, the `useEffect` that syncs it, and the `theme`/`setTheme` props passed to `Header` and `CriteriaProfile`.

**Step 3: Update `Header.tsx`**

Remove `theme` and `setTheme` from props. Instead:
```typescript
const { theme, toggleTheme } = useProjectStore(s => ({ theme: s.theme, toggleTheme: s.toggleTheme }));
```

**Step 4: Update `CriteriaProfile.tsx`**

Remove `theme` from props. Instead:
```typescript
const theme = useProjectStore(s => s.theme);
```

**Step 5: Verify in browser**

```bash
npm run dev
```
Toggle dark mode. Confirm it persists on refresh. Confirm RadarChart colors update.

**Step 6: Commit**

```bash
git add src/store/useProjectStore.ts src/App.tsx src/components/Header.tsx src/components/CriteriaProfile.tsx
git commit -m "refactor: move theme state to Zustand store, remove prop drilling"
```

---

### Task 10: Fix `calculateAllForScenario` mutation/return inconsistency

**Files:**
- Modify: `src/utils.ts`
- Modify: `src/store/useProjectStore.ts`

**Context:** `calculateAllForScenario` both mutates its argument AND returns it. The store uses the mutation (inside `produce`), then `Object.assign`s the return value redundantly. This makes the function's contract ambiguous.

**Step 1: Make `calculateAllForScenario` a pure function (return only, no mutation)**

In `src/utils.ts`, change the function to return a new `Calculations` object:
```typescript
export function calculateAllForScenario(scenario: Scenario): Calculations {
  // ... existing calculation logic ...
  return {
    avgScores,
    mainScores,
    totalScore,
    ps,
    pv,
    ecv,
  };
}
```
Remove the line `scenario.calculations = { ... }`.

**Step 2: Update the store call site**

In `useProjectStore.ts`, inside `updateActiveScenario`, replace the current call with:
```typescript
activeScenario.calculations = calculateAllForScenario(activeScenario);
```
This is correct because `activeScenario` is an Immer draft — mutation is expected here.

**Step 3: Build to verify**

```bash
npm run build
```

**Step 4: Smoke test in browser**

Adjust a score slider. Confirm ECV and Ps update in Dashboard.

**Step 5: Commit**

```bash
git add src/utils.ts src/store/useProjectStore.ts
git commit -m "refactor: make calculateAllForScenario pure (returns Calculations, no mutation)"
```

---

### Task 11: Fix `IndividualScorecard` hardcoded `raters[0]`

**Files:**
- Modify: `src/components/IndividualScorecard.tsx`

**Context:** Score updates write to `draft.raters[0].scores[sf.id]` explicitly. When switching from group mode (multiple raters) back to individual mode, extra raters persist silently and still influence the averaged `mainScores`.

**Step 1: In the `updateActiveScenario` call in `IndividualScorecard`, fix the write**

The update should write to `raters[0]` by intent (individual = single rater). However, the real fix is that switching TO individual mode should trim the raters array to exactly 1 entry.

Find where the individual/group toggle is handled (likely `Scorecard.tsx` or store). When switching to individual mode:
```typescript
updateActiveScenario(draft => {
  draft.scoringMode = 'individual';
  draft.raters = [draft.raters[0]]; // trim to one rater
});
```

**Step 2: Verify in browser**

```bash
npm run dev
```
1. Add 3 raters in group mode, set different scores
2. Switch to individual mode
3. Adjust a score
4. Switch back to group mode
5. Verify only 1 rater remains, not 3

**Step 3: Commit**

```bash
git add src/components/Scorecard.tsx src/components/IndividualScorecard.tsx
git commit -m "fix: trim extra raters when switching from group to individual scoring mode"
```

---

### Task 12: Move `window.confirm` out of Zustand store

**Files:**
- Modify: `src/store/useProjectStore.ts`
- Modify: `src/components/Header.tsx`

**Context:** `handleNewProject` calls `window.confirm` inside a Zustand action. Side effects (UI dialogs) should not live inside state mutations.

**Step 1: Remove the `confirm` from the store action**

In `useProjectStore.ts`, change `handleNewProject` to unconditionally reset state:
```typescript
handleNewProject: () => set(() => ({ project: getNewProject() })),
```

**Step 2: Add the confirmation to the component**

In `Header.tsx`, wherever "New Project" is clicked:
```typescript
const handleNew = () => {
  if (window.confirm('Start a new project? Unsaved changes will be lost.')) {
    handleNewProject();
  }
};
```

**Step 3: Commit**

```bash
git add src/store/useProjectStore.ts src/components/Header.tsx
git commit -m "refactor: move window.confirm out of Zustand store to component"
```

---

### Task 13: Fix `FormattedNumberInput` stale state on scenario switch

**Files:**
- Modify: `src/components/Financials.tsx`

**Context:** The `useEffect` sync condition fails when the external `value` changes to the same number from a different scenario (because `parsedLocal === value`), leaving stale formatted text on screen.

**Step 1: Add a `key` prop to each `FormattedNumberInput` in `Financials.tsx`**

The simplest fix: force remount when the scenario changes by passing the `scenarioId` as part of the key:
```tsx
<FormattedNumberInput
  key={`${activeScenario.scenarioId}-devCost`}
  value={activeScenario.financials.devCost}
  onChange={...}
/>
```
Do this for all `FormattedNumberInput` instances in `Financials.tsx`.

**Step 2: Verify in browser**

```bash
npm run dev
```
1. Set devCost to $100,000 in scenario A
2. Duplicate scenario, change devCost to $100,000 in B (same value)
3. Switch back to A — confirm the displayed value is correct and not stale

**Step 3: Commit**

```bash
git add src/components/Financials.tsx
git commit -m "fix: add scenario-scoped key to FormattedNumberInput to prevent stale state"
```

---

## Phase 3: Feature Additions

---

### Task 14: Add scenario rename UI

**Files:**
- Modify: `src/components/ScenarioSelector.tsx`
- Modify: `src/store/useProjectStore.ts`
- Modify: `src/types.ts` (verify `Scenario.name` exists)

**Context:** Scenario names appear in the dropdown as read-only text. Users can't rename them.

**Step 1: Add `renameScenario` action to store**

```typescript
renameScenario: (scenarioId: string, name: string) =>
  set(produce(state => {
    const s = state.project.scenarios.find(s => s.scenarioId === scenarioId);
    if (s) s.name = name;
  })),
```

**Step 2: Add inline rename to `ScenarioSelector`**

Next to each scenario option in the dropdown, add a small edit icon. On click, show an inline input pre-filled with the current name. On blur or Enter, call `renameScenario`.

Use a `useState` for the edit mode:
```typescript
const [editingId, setEditingId] = useState<string | null>(null);
const [editValue, setEditValue] = useState('');
```

**Step 3: Verify in browser**

```bash
npm run dev
```
Rename a scenario. Confirm the name persists after save/reload.

**Step 4: Commit**

```bash
git add src/components/ScenarioSelector.tsx src/store/useProjectStore.ts
git commit -m "feat: add scenario rename UI to ScenarioSelector"
```

---

### Task 15: Replace clipboard workflow with real AI analysis in `AiPromptTab`

**Files:**
- Modify: `src/components/AiPromptTab.tsx`
- Modify: `package.json`
- Create: `src/lib/ai.ts`
- Modify: `.env.example` (add `VITE_ANTHROPIC_API_KEY` or `VITE_GEMINI_API_KEY`)

**Context:** `AiPromptTab` currently only builds a prompt for the user to manually paste into Gemini. We can wire it to Claude (or Gemini) directly.

> **Note:** Calling an AI API directly from the browser requires an API key exposed to the client. For a personal/local tool this is acceptable. For a shared deployment, a backend proxy would be needed. Implement client-side first.

**Step 1: Install the Anthropic SDK**

```bash
npm install @anthropic-ai/sdk
```

**Step 2: Create `src/lib/ai.ts`**

```typescript
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: import.meta.env.VITE_ANTHROPIC_API_KEY,
  dangerouslyAllowBrowser: true,
});

export async function analyzeProject(prompt: string): Promise<string> {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
  });
  const block = message.content[0];
  if (block.type !== 'text') throw new Error('Unexpected response type');
  return block.text;
}
```

**Step 3: Update `AiPromptTab.tsx`**

Add state:
```typescript
const [isLoading, setIsLoading] = useState(false);
const [response, setResponse] = useState<string>('');
const [error, setError] = useState<string>('');
```

Add handler:
```typescript
const handleAnalyze = async () => {
  setIsLoading(true);
  setError('');
  try {
    const result = await analyzeProject(generatedPrompt);
    setResponse(result);
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Unknown error');
  } finally {
    setIsLoading(false);
  }
};
```

Add an "Analyze with Claude" button next to the existing "Copy" button. Render the `response` in a read-only textarea below the prompt. Show a spinner when `isLoading`.

**Step 4: Add `.env.example`**

```
VITE_ANTHROPIC_API_KEY=your-api-key-here
```

**Step 5: Add `.env.local` to `.gitignore`** (verify it's already there)

**Step 6: Test**

```bash
echo "VITE_ANTHROPIC_API_KEY=sk-ant-..." > .env.local
npm run dev
```
Fill in project details, go to AI-PRISM Prompt tab, click "Analyze with Claude". Confirm response appears.

**Step 7: Commit**

```bash
git add src/lib/ai.ts src/components/AiPromptTab.tsx .env.example package.json package-lock.json
git commit -m "feat: wire AiPromptTab to Claude API for live project analysis"
```

---

## Execution Order Summary

| Phase | Task | Risk | Time |
|-|-|-|-|
| 1 | Remove next-themes | None | 5 min |
| 1 | Fix `as Project` cast | None | 5 min |
| 1 | Remove redundant TooltipProviders | None | 5 min |
| 1 | Add weight sum assertion | None | 10 min |
| 1 | Add displayNames | None | 5 min |
| 1 | Stabilize CashFlowRow keys | Low | 20 min |
| 2 | Type-safe memo props | Low | 30 min |
| 2 | Standardize useActiveScenario | Low | 20 min |
| 2 | Move theme to Zustand | Medium | 30 min |
| 2 | Refactor calculateAllForScenario | Low | 20 min |
| 2 | Fix raters[0] hardcoding | Medium | 20 min |
| 2 | Move window.confirm to component | Low | 10 min |
| 2 | Fix FormattedNumberInput stale state | Low | 10 min |
| 3 | Scenario rename UI | Low | 30 min |
| 3 | Claude API integration | Medium | 45 min |
