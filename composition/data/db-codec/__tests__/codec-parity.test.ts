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

  // Every key has a column since X-04: a new field ships with its column, migration and codec entry.
  it('has no column only for fields stored outside its row', () => {
    expect(Object.keys(codec.noColumn).sort()).toEqual([...(STORED_ELSEWHERE[codec.entity] ?? [])].sort());
  });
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

it('reads a project whose TRL nobody set back without one', () => {
  const { trl: _trl, ...unclaimed } = DEMO_PROJECTS[0]!;
  expect(decodeRow(projectCodec, encodeRecord(projectCodec, unclaimed))).not.toHaveProperty('trl');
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
