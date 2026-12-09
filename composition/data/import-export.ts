/**
 * PrismOS import/export utilities.
 *
 * Full portfolio state export/import as JSON (projects + ideas + portfolio settings).
 * The flat project CSV is modules/projects/model/project-csv.ts.
 *
 * All reads are validated with Zod safeParse. Malformed JSON and schema violations
 * return null rather than throwing.
 *
 * @see modules/projects/model/prism-project.ts
 * @see modules/ideas/model/idea-model.ts
 * @see modules/portfolio/model/prism-portfolio.ts
 */

import { z } from '@/shared/lib/zod';
import { PrismProjectSchema } from '@/modules/projects/model/prism-project';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';

// ---------------------------------------------------------------------------
// JSON export schema
// ---------------------------------------------------------------------------

const ExportEnvelopeSchema = z.object({
  /** Identifies this as a PrismOS export for forward-compat detection. */
  _type: z.literal('prismos-export'),
  /** Semver-style schema version. Increment when the shape changes. */
  _version: z.string(),
  /** ISO 8601 timestamp when the export was created. */
  exportedAt: z.string(),
  projects: z.array(PrismProjectSchema),
  ideas: z.array(IdeaModelSchema),
  portfolio: PortfolioSchema.nullable(),
});

type ExportEnvelope = z.infer<typeof ExportEnvelopeSchema>;

const EXPORT_VERSION = '1.0.0';

// ---------------------------------------------------------------------------
// JSON export
// ---------------------------------------------------------------------------

/**
 * Serialise the full portfolio state to a JSON string.
 *
 * The output is an `ExportEnvelope` object. PRISM evaluations and gate
 * decisions are embedded inside each `PrismProject` — no separate arrays
 * are needed because they are nested on the project entity.
 */
export function exportToJson(
  projects: PrismProject[],
  ideas: IdeaModel[],
  portfolio: Portfolio | null,
): string {
  const envelope: ExportEnvelope = {
    _type: 'prismos-export',
    _version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    projects,
    ideas,
    portfolio,
  };
  return JSON.stringify(envelope, null, 2);
}

// ---------------------------------------------------------------------------
// JSON import
// ---------------------------------------------------------------------------

/**
 * Parse and validate a PrismOS JSON export string.
 *
 * Returns the validated payload or `null` if the input is malformed JSON,
 * fails Zod validation, or is not a recognised PrismOS export envelope.
 * Never throws.
 */
export function importFromJson(
  json: string,
): { projects: PrismProject[]; ideas: IdeaModel[]; portfolio: Portfolio | null } | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  const result = ExportEnvelopeSchema.safeParse(parsed);
  if (!result.success) {
    return null;
  }

  return {
    projects: result.data.projects,
    ideas: result.data.ideas,
    portfolio: result.data.portfolio,
  };
}
