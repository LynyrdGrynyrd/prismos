# PrismOS Pre-Implementation Review — Round 2

> Paste this prompt into a fresh AI session along with the referenced files.
> This is a FOLLOW-UP review. Round 1 identified 5 critical issues and 5 concerns. All have been addressed. Your job is to verify the fixes and check for any remaining issues.

---

## Context from Round 1

The Round 1 review (`docs/reviews/2026-03-26-pre-implementation-review.md`) gave a verdict of **NEEDS REVISION** with these critical issues:

1. **Data model field name drift** — spec and prompt plan used different field names than the code
2. **`Partial<PrismProject>` shallow merge** — unsafe for nested objects
3. **CLAUDE.md said "no direct localStorage" but slices do it** — architectural contract mismatch
4. **Parallel execution conflicts on shared files** — multiple plans claimed the same files
5. **Roadmap items not traced to spec/prompts** — Phase 3-5 items lacked implementation units

**Actions taken since Round 1:**
- All 21 failing tests fixed → **806/806 tests now pass**
- Data model frozen: `spec-v2.md` and `prompt_plan_v2.md` field names reconciled to match actual `types/prism-project.ts`. Banner added at top of spec.
- `CLAUDE.md` updated: Charts row corrected (Recharts only, visx deferred), repo abstraction NOTE added explaining direct localStorage is intentional, Phase 1 Shipped Features section added listing all built features.
- `prompt_plan_v2.md` updated with File Ownership Rules section — hot files identified, sequential constraints specified, safe parallel groups documented.
- `work_journal_v2.md` updated: status changed from "Planning" to "Phase 1 Complete", full implementation log added, key decisions documented.
- Roadmap Phases 3-5 are explicitly labeled as directional (detailed specs to be written when those phases begin).
- The edit form only modifies top-level fields — financials edited on a separate page, avoiding the deep-merge concern entirely.

---

## Documents to Review (same corpus, updated)

### Tier 1: Foundation
1. **`CLAUDE.md`** — UPDATED: Charts row, repo abstraction note, Phase 1 Shipped Features
2. **`docs/ROADMAP.md`** — Unchanged
3. **`docs/plans/spec-v2.md`** — UPDATED: Data model frozen banner, field names reconciled

### Tier 2: Implementation Plans
4. **`docs/plans/prompt_plan_v2.md`** — UPDATED: File Ownership Rules section added
5. **`docs/plans/ai-prism-plan.md`** — Unchanged
6. **`docs/plans/project-edit-plan.md`** — Unchanged
7. **`docs/plans/work_journal_v2.md`** — UPDATED: Current state, implementation log, decisions

### Tier 3: Round 1 Review
8. **`docs/reviews/2026-03-26-pre-implementation-review.md`** — The review you're following up on

### Tier 4: Code Verification (spot-check)
9. **`types/prism-project.ts`** — Verify spec field names match
10. **`store/prism-project-slice.ts`** — Verify `updatePrismProject` behavior

---

## Review Checklist — Round 2

### A. Verify Round 1 Fixes

For each Round 1 critical issue, verify the fix:

| R1 Issue | Expected Fix | Check |
|-|-|-|
| 1. Field name drift | spec-v2.md and prompt_plan_v2.md now use `targetLaunchDate` (matching code) | [ ] Verify no remaining mismatches |
| 2. Shallow merge risk | Edit form only sends top-level fields; financials are separate | [ ] Verify spec-v2.md documents this constraint |
| 3. CLAUDE.md vs reality | NOTE added explaining direct localStorage is intentional | [ ] Verify note is clear and accurate |
| 4. Parallel file conflicts | File Ownership Rules section in prompt_plan_v2.md | [ ] Verify ownership table is complete and correct |
| 5. Roadmap traceability | Phases 3-5 labeled as directional | [ ] Verify this is clear |

### B. Verify Round 1 Concerns

| R1 Concern | Expected Fix | Check |
|-|-|-|
| 1. Gate 0 vs Gate 1 | Gate 0 removed from spec | [ ] Verify |
| 2. Recharts vs visx | CLAUDE.md updated to "Recharts only" | [ ] Verify |
| 3. Stale work journal | Journal updated with implementation log | [ ] Verify |
| 4. AI-PRISM highest risk | Acknowledged, documented | [ ] Verify mitigation plan exists |
| 5. Failing tests | 806/806 pass | [ ] Run `npm run test` to verify |

### C. New Issues Check

Now that Round 1 issues are addressed, check for anything NEW:

- [ ] Are there any new internal consistency issues introduced by the fixes?
- [ ] Does the File Ownership section introduce new constraints that conflict with the prompt ordering?
- [ ] Is the "Data Model Frozen" banner accurate — do ALL spec field names match the code?
- [ ] Are there any features listed in CLAUDE.md's "Phase 1 Shipped Features" that don't actually work?
- [ ] Does the test suite (806 tests) adequately cover the Phase 1 shipped features?

### D. Overall Readiness

- [ ] Can a developer pick up `prompt_plan_v2.md` and execute Prompt 1.1 right now without ambiguity?
- [ ] Are there any remaining blockers to beginning Phase 2 implementation?
- [ ] What is the revised risk level (lower/same/higher than Round 1)?

---

## Output Format

```markdown
# PrismOS Pre-Implementation Review — Round 2

## Round 1 Fix Verification
| R1 Issue | Fix Status | Notes |
|-|-|-|
| 1. Field name drift | VERIFIED / PARTIAL / NOT FIXED | ... |
| 2. Shallow merge | VERIFIED / PARTIAL / NOT FIXED | ... |
| 3. CLAUDE.md reality | VERIFIED / PARTIAL / NOT FIXED | ... |
| 4. File ownership | VERIFIED / PARTIAL / NOT FIXED | ... |
| 5. Roadmap tracing | VERIFIED / PARTIAL / NOT FIXED | ... |

## New Issues Found
[Numbered list, or "None found"]

## Remaining Concerns
[Numbered list, or "All Round 1 concerns addressed"]

## Revised Ratings
| Category | R1 Rating | R2 Rating | Change |
|-|-|-|-|
| Internal Consistency | FAIL | ? | ... |
| Completeness | CONCERN | ? | ... |
| Architectural Soundness | FAIL | ? | ... |
| Cooper Framework Fidelity | CONCERN | ? | ... |
| UI/UX Coherence | CONCERN | ? | ... |
| Testing Adequacy | CONCERN | ? | ... |
| Risk Assessment | FAIL | ? | ... |

## Verdict
[ ] READY TO IMPLEMENT
[ ] READY WITH CONDITIONS (list conditions)
[ ] NEEDS REVISION (list what needs revision)
```
