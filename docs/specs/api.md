# API: a read-only public API for DB mode

A design note. The first step, an MCP server that reads an exported file, is built (`docs/mcp.md`): its answer shapes and functions (`composition/mcp/portfolio-answers.ts`) are the ones these endpoints would use. The endpoints, the tokens and an MCP address are built too, as `docs/mcp.md` describes. They differ from this note in three ways: every member makes their own tokens, not a director alone; a token reads everything its maker sees, without scopes; and lists come whole, without pages. Since then a token can also be made to add ideas, risks and AI scores and to change a project's facts, under "What it can change" in `docs/mcp.md`. The rest below is history. The owner asked, on 2026-12-16, to consider API endpoints for the future. This page says what a first version would offer, how it would authenticate and limit callers, and what it must not do, so that the work can be planned when it is wanted. Nothing here changes the app today.

Item ids: API-. Paths are as of the commit that adds this page.

## Why not the routes we have

`app/api/dal/` already answers JSON, but it is the app's own storage proxy, not an API:

- Its shapes are the stored records (`composition/data/dal.ts`), which change whenever a feature adds a field.
- It holds stored values only. ECV, PI, the PRISM total and Ps are derived on load (`deriveFinancials`, `currentEvaluation`), so a caller reading a stored project could show numbers the app would never show.
- It takes writes, carries the base-version header for the project write queue, and authenticates by the session cookie, so a script would have to sign in as a person.

A public API needs a contract of its own that changes only by version.

## Items

### API-01. Versioned read-only endpoints
- DB mode only. In localStorage mode the data never leaves the browser, so there is nothing for a server to serve.
- Under `/api/v1/`, GET only:
  - `projects`: id, name, stage, gate, process variant, track, status, dates, and the numbers at the project's gate as the app shows them. ECV is null at Gate 1 and for an AI-adoption project, with the reason (`AI_ADOPTION_NO_ECV`). The PRISM total and Ps are null until 7 of 7, and a Ps carries `PS_DISCLAIMER`.
  - `projects/{id}/risks` and `risks` (open risks across active projects, most severe first, `openRisksAcross`), each with its band (`riskBand`).
  - `projects/{id}/gate-reviews`: decision, gate, date, conditions.
  - `portfolio`: counts by stage and status, ECV and resources remaining for product projects only (`isProductProject`).
- Every number comes from the same model functions the screens use, run on the server. Nothing is computed twice in a second way.
- JSON with ISO 8601 dates, and date-only fields kept as `YYYY-MM-DD`. Money is a number with its unit field, as stored (`resourcesRemainingUnit`). Lists page by cursor, at most 100 per page.
- Errors as `application/problem+json` (RFC 9457).
- Fields may be added within v1. A removal or a change of meaning is v2.

### API-02. Personal access tokens
- A director creates a token on the settings page, names it, picks its scopes and an expiry, and sees it once.
- Stored as a hash, with a short visible prefix so the list can tell tokens apart. Each records its creator, created and last-used dates, and can be revoked at once.
- Scopes: `read:projects`, `read:risks`, `read:portfolio`. A token never exceeds its creator's role (`platform/auth/permissions.ts`), and it stops working if the creator is removed or loses the role.
- Sent as `Authorization: Bearer <token>`, checked in the route handler. `proxy.ts` must not load Better Auth or the database (knot 3 in `docs/knots.md`), so the check cannot live there.
- Better Auth 1.7.30, as installed, ships no API-key plugin (its `bearer` plugin carries session tokens). So the first step is to check for a maintained package and its license (`docs/architecture/dependency-audit.md`), or else add one table with a migration.

### API-03. Rate limit
- A fixed window per token, for example 60 requests a minute, stored in the database as Better Auth's auth limiter stores its own (`platform/auth/auth.ts`). Over the limit: 429 with `Retry-After`.

### API-04. OpenAPI document
- `/api/v1/openapi.json`, built from the response schemas with Zod 4's `z.toJSONSchema`, so the document and the code cannot drift. A contract test fails when a route answers outside its schema.

## Not in v1

- Writes. When they come, they go through `editProject` and `recordGateDecision` (`modules/projects/state/prism-project-write.ts`, `modules/gates/state/gate-review-slice.ts`) or their server equivalents, never straight to the DAL, so a stage move still needs a recorded gate decision.
- Webhooks (a gate decision recorded, a risk added).
- CORS for browser callers. v1 is for servers, scripts and BI tools; a spreadsheet or BI tool that can send an Authorization header can read it.

## Open questions for the owner

1. Who calls it first: a BI tool, a script, or another app? That decides whether paging or a flat export comes first.
2. Should financial inputs (S, C, V, D, the probabilities) be readable, or only the derived numbers?
3. Should tokens belong to the person who made them, or to the workspace?
