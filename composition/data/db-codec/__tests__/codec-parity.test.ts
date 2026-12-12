import { describe, expect, it } from 'vitest';
import { DEMO_GATE_REVIEWS, DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { MATERIALS_GATE_REVIEWS } from '@/composition/demo/demo-materials';
import { decodeRow, encodeRecord } from '../codec';
import { gateReviewCodec } from '../gate-review';
import { ideaCodec } from '../idea';
import { portfolioCodec } from '../portfolio';
import { postLaunchReviewCodec } from '../post-launch-review';
import { projectCodec } from '../project';
import { scenarioCodec } from '../scenario';
import { keyResultCodec, objectiveCodec } from '../objective';
import { scorecardCodec, scorecardRaterCodec } from '../scorecard';

const CODECS = [
  projectCodec,
  ideaCodec,
  portfolioCodec,
  gateReviewCodec,
  postLaunchReviewCodec,
  scenarioCodec,
  objectiveCodec,
  keyResultCodec,
  scorecardCodec,
  scorecardRaterCodec,
];

/**
 * Schema keys with no column yet. X-04 adds their columns and empties this list. It may shrink,
 * never grow: a new field ships with its column, its migration and its codec entry.
 */
const NO_COLUMN_YET: Readonly<Record<string, readonly string[]>> = {
  projects: [
    'sponsor', 'lead', 'stakeholders', 'vocEvidenceNotes', 'technologyNewness', 'marketNewness',
    'killedAt', 'completedAt', 'stageChangedAt', 'nextGateDate', 'targetLaunchDate',
    'actualLaunchDate', 'projectedGateDates', 'hitRateMet', 'postLaunchReviewComplete', 'charter',
    'customerQualifications', 'mrl', 'scaleUpStage', 'endMarkets', 'sustainability',
  ],
  ideas: [
    'score', 'declineReason', 'prismEvaluationId', 'reviewNotes', 'reviewedAt', 'reviewedBy',
    'createdAt', 'updatedAt',
  ],
  postLaunchReviews: [
    'retrospectiveNotes', 'teamDeliveredAsPromised', 'gateApprovedEcv', 'gateApprovedAt', 'updatedAt',
  ],
  scenarios: ['updatedAt'],
};

/** Stored, but outside the entity's own row. */
const STORED_ELSEWHERE: Readonly<Record<string, readonly string[]>> = {
  scenarios: ['includedProjectIds'], // scenarioProjects rows
  objectives: ['keyResults'], // keyResults rows
  scorecards: ['raters'], // scorecardRaters rows
  scorecardRaters: ['scores'], // scorecardScores rows
  portfolio: ['strategicBuckets'], // inside the settings JSON
};

describe.each(CODECS)('$entity codec', (codec) => {
  it('maps every schema key once, to a column or to noColumn', () => {
    expect([...Object.keys(codec.fields), ...Object.keys(codec.noColumn)].sort()).toEqual(
      Object.keys(codec.schema.shape).sort(),
    );
  });

  it('has no column only for the frozen fields', () => {
    const frozen = [...(NO_COLUMN_YET[codec.entity] ?? []), ...(STORED_ELSEWHERE[codec.entity] ?? [])];
    expect(Object.keys(codec.noColumn).sort()).toEqual(frozen.sort());
  });
});

it('the frozen list only shrinks (39 fields when X-03 landed)', () => {
  expect(Object.values(NO_COLUMN_YET).flat().length).toBeLessThanOrEqual(39);
});

it('reads back every mapped field of each demo project (epoch-ms dates as the same instant)', () => {
  const pick = (record: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(projectCodec.fields).map(([key, field]) => [
        key,
        field.encoding === 'epochMs' ? Date.parse(String(record[key])) : record[key],
      ]),
    );

  for (const project of DEMO_PROJECTS) {
    const decoded = decodeRow(projectCodec, encodeRecord(projectCodec, project));
    expect(decoded).not.toBeNull();
    expect(pick(decoded ?? {})).toEqual(pick(project));
  }
});

it('reads back every field of each demo gate review, conditions included (epoch-ms dates as the same instant)', () => {
  const instant = (review: Record<string, unknown>) => ({
    ...review,
    createdAt: Date.parse(String(review['createdAt'])),
    updatedAt: Date.parse(String(review['updatedAt'])),
  });

  for (const review of [...DEMO_GATE_REVIEWS, ...MATERIALS_GATE_REVIEWS]) {
    const decoded = decodeRow(gateReviewCodec, encodeRecord(gateReviewCodec, review));
    expect(decoded).not.toBeNull();
    expect(instant(decoded ?? {})).toEqual(instant(review));
  }
});
