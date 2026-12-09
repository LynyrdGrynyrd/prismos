/**
 * /api/dal/optimize — RESERVED ROUTE (no implementation yet, Tier 1 client-side only).
 *
 * This stub exists to lock the route path so future server-side optimization
 * (when YALPS proves slow at >200 projects, or DAL-mode wants to keep the
 * solver bundle off the client) doesn't get parked at an inconsistent URL.
 *
 * The pure-fn signature lives in `modules/scenarios/model/optimizer-milp.ts`:
 *   `optimizePortfolioMilp(projects, constraints) → MilpResult`
 *
 * When this stub is implemented, the API handler should:
 *   1. Authenticate via Better Auth (DAL-mode required for this route)
 *   2. Load projects from the DAL
 *   3. Validate `constraints` body via `OptimizationConstraintArraySchema` (Zod)
 *   4. Call `optimizePortfolioMilp(projects, constraints)` server-side
 *   5. Return `MilpResult` as JSON
 *
 * @see modules/scenarios/model/optimizer-milp.ts
 * @see docs/plans/2026-04-26-portfolio-optimization-design.md § C1
 */

import { NextResponse } from 'next/server';

export function POST(): NextResponse {
  return NextResponse.json(
    {
      error: 'not-implemented',
      message:
        'Server-side portfolio optimization is reserved for a future release. ' +
        'Use the client-side optimizer surfaced on /scenarios for now.',
      reservedSince: '2026-04-26',
    },
    { status: 501 },
  );
}
