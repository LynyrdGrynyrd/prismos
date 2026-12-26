import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import * as dbSchema from '@/db/schema';
import {
  flushQueuedPrismProjectWrites,
  resetPrismProjectWriteQueueForTests,
} from '@/modules/projects/state/prism-project-write';

// DB mode as the app runs it: the store saves through the Drizzle DAL to a migrated SQLite file.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prismos-reload-'));
const client = createClient({ url: `file:${path.join(dir, 'reload.db')}` });

beforeAll(async () => {
  await migrate(drizzle(client, { schema: dbSchema }), { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
});

afterEach(() => {
  resetPrismProjectWriteQueueForTests();
  resetDALForTests();
});

afterAll(() => {
  client.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

it('a project killed through the store keeps its stage, kill date and reason after a reload', async () => {
  const dal = createDrizzleDAL(drizzle(client, { schema: dbSchema }));
  setDAL(dal);
  const project = { ...structuredClone(DEMO_PROJECTS[0]!), id: 'reload-project', status: 'active' as const };
  await dal.projects.create(project);
  await useStore.getState().loadPrismData();

  useStore.getState().updatePrismProject(project.id, { status: 'killed', killReason: 'spun-out' });
  const killed = useStore.getState().prismProjects.find((candidate) => candidate.id === project.id);
  expect(killed?.killedAt).toBeDefined();
  flushQueuedPrismProjectWrites();
  await vi.waitFor(async () => expect((await dal.projects.get(project.id))?.status).toBe('killed'));

  useStore.setState({ prismProjects: [] });
  await useStore.getState().loadPrismData();

  expect(useStore.getState().prismProjects.find((candidate) => candidate.id === project.id)).toMatchObject({
    status: 'killed',
    stage: project.stage,
    killedAt: killed?.killedAt,
    killReason: 'spun-out',
  });
});
