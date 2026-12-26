import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_GATE_REVIEWS } from '@/composition/demo/demo-portfolio';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { GateProjectState, GateReviewRecord } from '@/modules/gates/model/gate-review';
import { createDrizzleDAL } from '../dal-server';
import { encodeRecord } from '../db-codec/codec';
import { gateReviewCodec } from '../db-codec/gate-review';
import { projectCodec } from '../db-codec/project';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0060_add_projects_killReason';
const killedAt = '2026-12-01T00:00:00.000Z';
const project = makeProject({ id: 'p1', status: 'killed', killedAt });
const killed: GateProjectState = { stage: project.stage, gateNumber: project.gateNumber, status: 'killed' };
const review: GateReviewRecord = { ...DEMO_GATE_REVIEWS[0]!, id: 'review-before', projectId: 'p1', decision: 'kill', after: killed };

let older: OlderDatabase;

/** A project killed, and its review, before a Kill took a reason. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, project));
  await older.insertOlderRow('gateReviews', encodeRecord(gateReviewCodec, review));
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migration ${MIGRATION}`, () => {
  it('keeps a project killed before it, with no reason', async () => {
    const dal = createDrizzleDAL(older.db);
    const stored = await dal.projects.get('p1');
    expect(stored).toMatchObject({ status: 'killed', killedAt });
    expect(stored).not.toHaveProperty('killReason');
    expect((await dal.gateReviews.get('review-before'))?.after).toStrictEqual(killed);
  });

  it('keeps the reason once written, on the project and in the review', async () => {
    const dal = createDrizzleDAL(older.db);
    await dal.projects.create({ ...project, id: 'p2', killReason: 'market' });
    expect((await dal.projects.get('p2'))?.killReason).toBe('market');
    await dal.gateReviews.create({ ...review, id: 'review-after', projectId: 'p2', after: { ...killed, killReason: 'market' } });
    expect((await dal.gateReviews.get('review-after'))?.after?.killReason).toBe('market');
  });
});
