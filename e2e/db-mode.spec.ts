import { readFile } from 'node:fs/promises';
import { checkLargeHistory } from './history-scale';
import { createHmac } from 'node:crypto';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';

import { isAuthEnabled } from '../platform/runtime/auth-flag';
import { formatCurrencyShort } from '@/shared/lib/format-utils';

const OWNER = 'owner@example.test';
const PASSWORD = 'db-mode-e2e-password-9';

async function signIn(page: Page, email: string, path = '/sign-in') {
  await page.goto(path);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
}

/** RFC 6238 (SHA-1, 30 s, 6 digits): the code an authenticator app shows for a base32 secret. */
function totp(secret: string) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret.replace(/=+$/, '').toUpperCase()].map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hmac = createHmac('sha1', key).update(counter).digest();
  const offset = hmac.readUInt8(hmac.length - 1) & 0xf;
  return String((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Keeps a page out of date, for what happens when its save meets a colleague's change: a slow run could show it first. */
const keepOutOfDate = (page: Page) => page.route('**/api/dal/versions', (route) => route.abort());
/** Asks at once for what the team changed, as coming back to the tab does. */
const look = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

// docs/specs/platform.md, X-04 and X-05. Runs in CI's db-e2e job, in order, against a DB-mode build on
// an empty database: the first test's sign-up is the owner, and the later ones sign in as the owner.
test.describe('DB mode', () => {
  test.skip(!isAuthEnabled(), 'needs a DB-mode build with NEXT_PUBLIC_AUTH_ENABLED=true');
  test.describe.configure({ mode: 'serial' });
  // The invited evaluator's session, kept so a later test needs no sign-in: sign-ins are rate limited.
  let evaluatorSession: Awaited<ReturnType<BrowserContext['storageState']>> | undefined;
  let ownerSession: Awaited<ReturnType<BrowserContext['storageState']>> | undefined;

  test('a project keeps its sponsor, lead, end market and Kill, with its reason, after a reload', async ({ page }) => {
    await page.goto('/sign-up');
    await page.getByLabel('Name').fill('E2E Owner');
    await page.getByLabel('Email').fill(OWNER);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page, 'needs an empty database: sign-up closes after its first account').not.toHaveURL(/sign-up/);

    await page.goto('/pipeline');
    await page.getByRole('button', { name: 'Add Project' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Project name').fill('E2E Low-Haze Film');
    await dialog.getByPlaceholder('Lead name').fill('E2E Lead');
    await dialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
    await dialog.getByPlaceholder('Project summary and objectives').fill('A recycled-content grade at virgin clarity.');
    const created = page.waitForResponse((response) => response.url().endsWith('/api/dal/projects') && response.request().method() === 'POST');
    await dialog.getByRole('button', { name: 'Add Project' }).click();
    expect((await created).status()).toBe(201);
    await expect(page.getByRole('heading', { level: 1, name: 'E2E Low-Haze Film' })).toBeVisible();

    // A financial edit goes straight to the project write queue, which saves it.
    const projectPage = page.url();
    await page.goto(`${projectPage}/financials`);
    const costSaved = page.waitForResponse((response) => response.url().includes('/api/dal/projects/') && response.request().method() === 'PATCH');
    await page.getByLabel('Development estimate (D, $)').fill('1,250,000');
    await page.keyboard.press('Tab');
    expect((await costSaved).ok()).toBe(true);
    await page.reload();
    await expect(page.getByLabel('Development estimate (D, $)')).toHaveValue('1,250,000');

    // A reload inside the queue's 750 ms: the save goes out as the page unloads, and only a
    // kept-alive request outlives the page. (A Playwright route cannot hold one: it loses it.)
    await page.getByLabel('Development estimate (D, $)').fill('1,300,000');
    await page.keyboard.press('Tab');
    await page.reload();
    await expect
      .poll(async () => {
        await page.reload();
        return page.getByLabel('Development estimate (D, $)').inputValue();
      }, { timeout: 10_000 })
      .toBe('1,300,000');
    await page.goto(projectPage);

    // A risk is stored in its own column (migration 0056).
    await page.getByRole('button', { name: 'Add risk' }).click();
    const riskForm = page.getByRole('form', { name: 'Add risk' });
    await riskForm.getByLabel('Risk', { exact: true }).fill('E2E resin shortage');
    await riskForm.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: 'Supply' }).click();
    await riskForm.getByRole('group', { name: 'Likelihood' }).getByRole('button', { name: 'Medium' }).click();
    await riskForm.getByRole('group', { name: 'Impact' }).getByRole('button', { name: 'High' }).click();
    const riskSaved = page.waitForResponse((response) => response.url().includes('/api/dal/projects/') && response.request().method() === 'PATCH');
    await riskForm.getByRole('button', { name: 'Add risk' }).click();
    expect((await riskSaved).ok()).toBe(true);
    await page.reload();
    await expect(page.getByRole('listitem').filter({ hasText: 'E2E resin shortage' })).toContainText('Supply · Likelihood Medium · Impact High');

    // Two saves of a project over 32 KB, the second queued behind the first: the browser counts a
    // kept-alive request against its 64 KiB until the answer's body arrives, so both must still go.
    await page.goto('/pipeline');
    await page.getByRole('button', { name: 'Add Project' }).click();
    const bigDialog = page.getByRole('dialog');
    await bigDialog.getByPlaceholder('Project name').fill('E2E Large Brief');
    await bigDialog.getByPlaceholder('Lead name').fill('E2E Lead');
    await bigDialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
    await bigDialog.getByPlaceholder('Project summary and objectives').fill('x'.repeat(40_000));
    await bigDialog.getByRole('button', { name: 'Add Project' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'E2E Large Brief' })).toBeVisible();
    await page.goto(`${page.url()}/financials`);
    await page.route('**/api/dal/projects/*', async (route) => {
      if (route.request().method() === 'PATCH') await new Promise((resolve) => setTimeout(resolve, 2_000));
      await route.continue();
    });
    const bigSaves: number[] = [];
    page.on('response', (response) => {
      if (response.request().method() === 'PATCH') bigSaves.push(response.status());
    });
    await page.getByLabel('Development estimate (D, $)').fill('1,111,111');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(900);
    await page.getByLabel('Development estimate (D, $)').fill('2,222,222');
    await page.keyboard.press('Tab');
    await expect.poll(() => bigSaves, { timeout: 10_000 }).toEqual([200, 200]);
    await page.unroute('**/api/dal/projects/*');
    await expect(page.getByText(/could not be saved/)).toHaveCount(0);
    await page.reload();
    await expect(page.getByLabel('Development estimate (D, $)')).toHaveValue('2,222,222');
    await page.goto(projectPage);

    await page.getByRole('button', { name: 'Edit project' }).click();
    await page.getByRole('group', { name: 'End markets' }).getByRole('button', { name: 'Packaging' }).click();
    await page.getByRole('button', { name: 'Kill' }).click();
    const confirm = page.getByRole('alertdialog');
    await confirm.getByRole('radio', { name: 'Market', exact: true }).click();
    await confirm.getByRole('button', { name: 'Kill' }).click();
    const saved = page.waitForResponse((response) => response.url().includes('/api/dal/projects/') && response.request().method() === 'PATCH');
    await page.getByRole('button', { name: 'Save' }).click();
    expect((await saved).ok()).toBe(true);

    await page.reload();
    const main = page.getByRole('main');
    await expect(main.getByText('Killed', { exact: true }).first()).toBeVisible();
    const fact = (term: string) => main.getByText(term, { exact: true }).locator('xpath=following-sibling::dd[1]');
    await expect(fact('Sponsor')).toHaveText('E2E Sponsor');
    await expect(fact('Lead')).toHaveText('E2E Lead');
    await expect(main.getByText('Packaging', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit project' }).click();
    await expect(page.getByRole('radiogroup', { name: 'Reason' }).getByRole('radio', { name: 'Market', exact: true })).toBeChecked();
  });

  test('a director invites an evaluator by link, which works once; a revoked link does not', async ({ page, browser }) => {
    await signIn(page, OWNER);
    await expect(page).toHaveURL(/\/dashboard/);
    ownerSession = await page.context().storageState();
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Team' }).click();
    const panel = page.getByRole('tabpanel');
    await panel.getByRole('button', { name: 'Create invite' }).click();
    await expect(panel.getByLabel('Invite link')).toHaveValue(/\/sign-up\?token=/);
    const link = await panel.getByLabel('Invite link').inputValue();
    await expect(panel.getByRole('table', { name: 'Open invites' })).toContainText('Evaluator');

    const guest = await browser.newContext();
    const invitee = await guest.newPage();
    await invitee.goto(link);
    await invitee.getByLabel('Name').fill('E2E Evaluator');
    await invitee.getByLabel('Email').fill('evaluator@example.test');
    await invitee.getByLabel('Password').fill(PASSWORD);
    await invitee.getByRole('button', { name: 'Create Account' }).click();
    await expect(invitee).toHaveURL(/\/dashboard/);
    const session: unknown = await (await invitee.request.get('/api/auth/get-session')).json();
    expect(session, JSON.stringify(session)).toHaveProperty('user.role', 'evaluator');
    evaluatorSession = await guest.storageState();
    await guest.close();

    const stranger = await browser.newContext();
    const reuse = await stranger.newPage();
    await reuse.goto(link);
    await expect(reuse.getByRole('heading', { level: 1, name: 'This invite is not valid.' })).toBeVisible();
    await expect(reuse.getByRole('button', { name: 'Create Account' })).toHaveCount(0);

    await page.reload();
    await page.getByRole('tab', { name: 'Team' }).click();
    await expect(panel.getByText('None', { exact: true })).toBeVisible();
    await panel.getByRole('radio', { name: 'Viewer' }).click();
    await panel.getByRole('button', { name: 'Create invite' }).click();
    await expect(panel.getByLabel('Invite link')).toHaveValue(/\/sign-up\?token=/);
    const revoked = await panel.getByLabel('Invite link').inputValue();
    await panel.getByRole('button', { name: /^Revoke the Viewer invite/ }).click();
    await expect(panel.getByText('None', { exact: true })).toBeVisible();
    await reuse.goto(revoked);
    await expect(reuse.getByRole('heading', { level: 1, name: 'This invite is not valid.' })).toBeVisible();
    await stranger.close();
  });

  test('a director can follow a project by name in audit history and return to recent sign-ins', async ({ browser }) => {
    if (!ownerSession) throw new Error('runs after the invite test, which signs the director in');
    const context = await browser.newContext({ storageState: ownerSession });
    try {
      const page = await context.newPage();
      await page.goto('/settings');
      await page.getByRole('tab', { name: 'Team' }).click();
      const history = page.getByRole('region', { name: 'Audit history' });
      const project = history.getByRole('combobox', { name: 'Project' });
      await expect(project).toBeVisible();
      const [recordId] = await project.selectOption({ label: 'E2E Low-Haze Film' });
      expect(recordId).toBeTruthy();
      await expect(history.getByLabel('Record ID')).toHaveValue(recordId!);
      const view = history.getByRole('button', { name: 'View changes' });
      await view.click();
      const entries = history.getByRole('listitem');
      const update = entries.filter({ hasText: 'update · projects' }).first();
      await expect(update).toContainText('E2E Owner');
      await expect(update).toContainText('E2E Low-Haze Film');
      await expect(entries.filter({ hasNotText: recordId! })).toHaveCount(0);
      const time = (await update.locator('time').getAttribute('datetime'))!;
      await update.locator('summary').click();
      await update.getByRole('button', { name: 'Filter by actor' }).click();
      await expect(history.getByLabel('Actor ID')).toBeFocused();
      const actor = await history.getByLabel('Actor ID').inputValue();
      expect(actor).toBeTruthy();
      await history.getByRole('combobox', { name: 'Event' }).selectOption({ label: 'Record updated' });
      await history.getByLabel('From (UTC)').fill(time.slice(0, 10));
      await history.getByLabel('Through (UTC)').fill(time.slice(0, 10));
      await view.click();
      await expect(update).toContainText(time);
      await expect(entries.filter({ hasNotText: 'update · projects' })).toHaveCount(0);

      const downloading = page.waitForEvent('download');
      await history.getByRole('button', { name: 'Export page to CSV' }).click();
      const download = await downloading;
      const csv = await readFile((await download.path())!, 'utf8');
      const events = csv.split('\r\n').slice(1);
      expect(events).toHaveLength(await entries.count());
      for (const row of events) expect(row).toContain(`,${actor},update,projects,${recordId},`);
      expect(csv).not.toContain('E2E Owner');
      expect(csv).not.toContain('E2E Low-Haze Film');

      const allMatches = page.waitForEvent('download');
      await history.getByRole('button', { name: 'Export all matches to CSV' }).click();
      const all = await allMatches;
      expect(all.suggestedFilename()).toMatch(/^pippin-audit-all-\d+-\d+\.csv$/);
      const matched = await readFile(await all.path(), 'utf8');
      expect(matched).toBe(csv);
      await expect(history.getByRole('status').filter({ hasText: 'CSV ready' })).toHaveText(
        'CSV ready for ' + events.length + (events.length === 1 ? ' event.' : ' events.'),
      );

      await page.setViewportSize({ width: 320, height: 800 });
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await page.evaluate(() => document.fonts.ready);
      expect(await history.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await history.getByRole('button', { name: 'Clear filter' }).click();
      await view.click();
      await expect(entries.filter({ hasText: 'Signed in' }).filter({ hasText: 'E2E Owner' }).first()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  // PRISM scores live on the project, whose save took edit:projects, so an evaluator's scores
  // were refused (403) and lost on reload.
  test('an evaluator scores PRISM, and the score survives a reload', async ({ browser }) => {
    if (!evaluatorSession) throw new Error('runs after the invite test, which signs the evaluator up');
    const context = await browser.newContext({ storageState: evaluatorSession });
    const page = await context.newPage();
    const refused: string[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/api/dal/') && response.status() >= 400) refused.push(`${response.status()} ${response.url()}`);
    });
    const projects: { id: string; name: string; prismEvaluations: { raterScores: unknown[] }[] }[] = await (
      await page.request.get('/api/dal/projects')
    ).json();
    const id = projects.find((project) => project.name === 'E2E Low-Haze Film')?.id;
    expect(id).toBeTruthy();

    await page.goto(`/pipeline/${id}/prism`);
    const score = page.getByRole('toolbar', { name: / score$/ }).first().getByRole('button', { name: 'Score 7 of 10' });
    await score.click();
    await expect
      .poll(async () => {
        const stored: { prismEvaluations: { raterScores: unknown[] }[] } = await (await page.request.get(`/api/dal/projects/${id}`)).json();
        return stored.prismEvaluations.at(-1)?.raterScores.length ?? 0;
      })
      .toBeGreaterThan(0);

    await page.reload();
    await expect(score).toHaveAttribute('aria-pressed', 'true');

    // Undo saves like any score (UX review, 2026-12-15): 7, then 4 saved, undo, 7 saved, reload.
    type Stored = { prismEvaluations: { raterScores: { criterionScores: { subFactorScores: { score: number }[] }[] }[] }[] };
    const storedFirst = async () => {
      const stored: Stored = await (await page.request.get(`/api/dal/projects/${id}`)).json();
      return stored.prismEvaluations.at(-1)?.raterScores[0]?.criterionScores[0]?.subFactorScores[0]?.score;
    };
    await page.getByRole('toolbar', { name: / score$/ }).first().getByRole('button', { name: 'Score 4 of 10' }).click();
    await expect.poll(storedFirst).toBe(4);
    await page.getByRole('button', { name: 'Undo last score' }).click();
    await expect(score).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(storedFirst).toBe(7);
    await page.reload();
    await expect(score).toHaveAttribute('aria-pressed', 'true');
    expect(refused).toEqual([]);
    await context.close();
  });

  test('a director and an evaluator score one project at the same time, and both keep their scores', async ({ browser }) => {
    if (!ownerSession || !evaluatorSession) throw new Error('runs after the invite test, which keeps both sessions');
    const contexts = await Promise.all([ownerSession, evaluatorSession].map((storageState) => browser.newContext({ storageState })));
    const [director, evaluator] = await Promise.all(contexts.map((context) => context.newPage()));
    if (!director || !evaluator) throw new Error('no pages');
    const refused: string[] = [];
    for (const page of [director, evaluator]) {
      page.on('response', (response) => {
        if (response.url().includes('/api/dal/') && response.status() >= 400) refused.push(`${response.status()} ${response.url()}`);
      });
    }
    const projects: { id: string; name: string }[] = await (await director.request.get('/api/dal/projects')).json();
    const id = projects.find((project) => project.name === 'E2E Low-Haze Film')?.id;
    const button = (page: Page, item: number, score: number) =>
      page.getByRole('toolbar', { name: / score$/ }).nth(item).getByRole('button', { name: `Score ${score} of 10` });

    // Both pages open before either saves, so each save is made from a copy the other's has outdated.
    for (const page of [director, evaluator]) await page.goto(`/pipeline/${id}/prism`);
    await expect(button(evaluator, 0, 7)).toHaveAttribute('aria-pressed', 'true');
    await expect(button(director, 0, 7)).toHaveAttribute('aria-pressed', 'false');
    await button(director, 0, 3).click();
    await button(evaluator, 1, 8).click();
    await evaluator.waitForTimeout(900);
    await button(director, 1, 2).click();
    await button(evaluator, 2, 9).click();

    type Stored = { prismEvaluations: { raters: { id: string; name: string }[]; raterScores: { raterId: string; criterionScores: { subFactorScores: { score: number }[] }[] }[] }[] };
    await expect
      .poll(async () => {
        const stored: Stored = await (await director.request.get(`/api/dal/projects/${id}`)).json();
        const evaluation = stored.prismEvaluations.at(-1);
        return evaluation?.raters
          .map((rater) => {
            const scores = evaluation.raterScores.find((record) => record.raterId === rater.id)?.criterionScores.flatMap((c) => c.subFactorScores.map((s) => s.score));
            return `${rater.name}: ${scores?.join(' ')}`;
          })
          .sort();
      }, { timeout: 10_000 })
      .toEqual(['E2E Evaluator: 7 8 9', 'E2E Owner: 3 2']);
    for (const page of [director, evaluator]) await page.reload();
    await expect(button(evaluator, 2, 9)).toHaveAttribute('aria-pressed', 'true');
    await expect(button(director, 1, 2)).toHaveAttribute('aria-pressed', 'true');
    expect(refused).toEqual([]);
    for (const context of contexts) await context.close();
  });

  test('an evaluator gets no edit control the API would refuse', async ({ browser }) => {
    if (!evaluatorSession) throw new Error('runs after the invite test, which signs the evaluator up');
    const context = await browser.newContext({ storageState: evaluatorSession });
    const page = await context.newPage();

    // Killed above, so out of the pipeline's first view.
    await page.goto('/pipeline?status=all');
    const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'E2E Low-Haze Film', exact: true }) });
    await expect(row).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Project' })).toHaveCount(0);

    await row.click();
    await expect(page.getByRole('heading', { level: 1, name: 'E2E Low-Haze Film' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit project' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add customer' })).toHaveCount(0);

    // On PRISM their own card opens; the director's is there to read, and stays hidden until theirs is complete.
    await page.getByRole('link', { name: 'PRISM', exact: true }).click();
    await expect(page.getByRole('region', { name: 'E2E Evaluator’s PRISM card' })).toBeVisible();
    await expect(page.getByRole('tabpanel', { name: 'Individual' }).getByRole('button', { name: /^(Add Rater|Rename |Remove )/ })).toHaveCount(0);
    await page.getByRole('group', { name: 'PRISM raters' }).getByRole('button', { name: /^E2E Owner/ }).click();
    const directors = page.getByRole('region', { name: 'E2E Owner’s PRISM card' });
    await expect(directors.getByText('Scores hidden until your own card is complete')).toBeVisible();
    await expect(directors.getByRole('button', { name: 'Score 3 of 10' }).first()).toBeDisabled();
    await expect(directors.locator('button[aria-pressed="true"]')).toHaveCount(0);

    await page.goto('/strategy');
    await expect(page.getByRole('heading', { name: 'Objectives' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Objective' })).toHaveCount(0);
    await context.close();
  });

  test("a member's first visit, with data of their own in the browser, loads the team's and copies nothing", async ({ browser }) => {
    if (!ownerSession || !evaluatorSession) throw new Error('runs after the invite test, which keeps both sessions');
    const [director, member] = await Promise.all([ownerSession, evaluatorSession].map((storageState) => browser.newContext({ storageState })));
    if (!director || !member) throw new Error('no contexts');
    // As on a server whose director has not opened the app yet: no browser's data is marked copied.
    const flag = (value: boolean) => director.request.put('/api/dal/settings', { data: { key: 'prismos-migration-done', value } });
    expect((await flag(false)).status()).toBe(200);
    const team: { id: string }[] = await (await director.request.get('/api/dal/projects')).json();
    await member.addInitScript((project) => {
      localStorage.setItem('prismos-prism-projects', JSON.stringify([project]));
    }, { ...team[0], id: 'my-own', name: 'My Own Film' });
    const page = await member.newPage();
    const refused: string[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/api/dal/') && response.status() >= 400) refused.push(`${response.request().method()} ${response.url()} ${response.status()}`);
    });

    // Killed in the first test, so out of the pipeline's first view.
    await page.goto('/pipeline?status=all');
    const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'E2E Low-Haze Film', exact: true }) });
    await expect(row).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'could not be loaded' })).toHaveCount(0);
    expect(refused).toEqual([]);
    expect(await (await director.request.get('/api/dal/projects')).json()).toHaveLength(team.length);

    expect((await flag(true)).status()).toBe(200);
    for (const context of [director, member]) await context.close();
  });

  test('a gate decision is stored with its project or not at all, and an edit of a deleted project says so', async ({ browser }) => {
    if (!ownerSession) throw new Error('runs after the invite test, which keeps both sessions');
    const context = await browser.newContext({ storageState: ownerSession });
    const [first] = await (await context.request.get('/api/dal/projects')).json();
    const project = { ...first, id: 'e2e-decision', name: 'E2E Decision Film', stage: 'discovery', gateNumber: 1, status: 'active' };
    delete project.killedAt;
    delete project.killReason;
    expect((await context.request.post('/api/dal/projects', { data: project })).status()).toBe(201);
    const reviews = async () => (await (await context.request.get('/api/dal/gate-reviews?projectId=e2e-decision')).json()).length;
    const stored = async () => (await context.request.get('/api/dal/projects/e2e-decision')).json();

    const page = await context.newPage();
    await keepOutOfDate(page);
    const kill = async () => {
      const review = page.getByRole('dialog', { name: 'Gate 1 Review' });
      if (!(await review.isVisible())) {
        await page.getByRole('button', { name: 'New Review' }).click();
        await review.getByRole('radio', { name: 'Kill' }).click();
        await review.getByRole('radio', { name: 'Market', exact: true }).click();
        await review.getByLabel(/^Rationale/).fill('No customer asked for it twice.');
      }
      await review.getByRole('button', { name: 'Record Review' }).click();
    };
    await page.goto('/pipeline/e2e-decision');
    await expect(page.getByRole('heading', { level: 1, name: 'E2E Decision Film' })).toBeVisible();
    // Someone else renames it after this page loaded it.
    const renamed = { ...(await stored()), name: 'E2E Renamed Film', updatedAt: new Date().toISOString() };
    expect(
      (await context.request.patch('/api/dal/projects/e2e-decision', { data: renamed, headers: { 'x-base-version': project.updatedAt } })).status(),
    ).toBe(200);

    await kill();
    await expect(page.getByText('Someone else changed “E2E Renamed Film”, so your change was not saved. Their version is shown.')).toBeVisible();
    expect(await reviews()).toBe(0);
    expect(await stored()).toMatchObject({ name: 'E2E Renamed Film', status: 'active' });

    // The form kept the decision; made from their version, it goes through.
    await kill();
    await expect(page.getByText('Gate 1: Kill. Project killed.')).toBeVisible();
    expect(await reviews()).toBe(1);
    expect(await stored()).toMatchObject({ status: 'killed' });

    expect((await context.request.delete('/api/dal/projects/e2e-decision')).status()).toBe(200);
    await page.getByRole('button', { name: 'Edit project' }).click();
    await page.getByLabel('Project Name').fill('Too late');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('“E2E Renamed Film” was deleted, so your change was not saved.')).toBeVisible();
    await expect(page.getByText('Project updated')).toHaveCount(0);
    await context.close();
  });

  test('two people edit one brief: the second is shown both texts, and neither is lost until they choose', async ({ browser }) => {
    if (!ownerSession) throw new Error('runs after the invite test, which keeps the session');
    const [first, second] = await Promise.all([browser.newContext({ storageState: ownerSession }), browser.newContext({ storageState: ownerSession })]);
    const [mine, theirs] = await Promise.all([second.newPage(), first.newPage()]);
    const projects: { id: string; name: string }[] = await (await mine.request.get('/api/dal/projects')).json();
    const id = projects.find((project) => project.name === 'E2E Low-Haze Film')?.id;
    const storedBrief = async () => {
      const project: { canvas?: { productDescription?: string; targetMarket?: string } } = await (await mine.request.get(`/api/dal/projects/${id}`)).json();
      return [project.canvas?.productDescription, project.canvas?.targetMarket];
    };
    for (const page of [mine, theirs]) {
      await page.goto(`/pipeline/${id}`);
      await page.getByRole('button', { name: 'Toggle project brief' }).click();
    }
    await theirs.getByLabel('Product Description').fill('Their film');
    await theirs.getByLabel('Target Market').fill('Their market');
    await expect.poll(storedBrief).toEqual(['Their film', 'Their market']);

    await mine.getByLabel('Product Description').fill('My film');
    await expect(mine.getByRole('alert').filter({ hasText: 'Someone else changed this brief' })).toBeVisible();
    await expect(mine.getByRole('group', { name: 'Their version: Product Description' })).toContainText('Their film');
    await expect(mine.getByRole('textbox', { name: 'Product Description' })).toHaveValue('My film');
    // Longer than the autosave rests, so a second try would have landed.
    await mine.waitForTimeout(3_500);
    expect(await storedBrief()).toEqual(['Their film', 'Their market']);

    await mine.getByRole('button', { name: 'Keep mine: Product Description' }).click();
    await expect.poll(storedBrief).toEqual(['My film', 'Their market']);
    await Promise.all([first.close(), second.close()]);
  });

  test('two directors after the meeting: both sign-offs stay, and costs they change side by side are both saved', async ({ browser }) => {
    if (!ownerSession) throw new Error('runs after the invite test, which keeps the session');
    const contexts = await Promise.all([ownerSession, ownerSession].map((storageState) => browser.newContext({ storageState })));
    const [ann, bob] = await Promise.all(contexts.map((context) => context.newPage()));
    if (!ann || !bob) throw new Error('no pages');
    await keepOutOfDate(bob);
    const get = async <T,>(path: string): Promise<T> => (await ann.request.get(`/api/dal/${path}`)).json();
    const [first] = await get<{ killedAt?: string; killReason?: string }[]>('projects');
    const { killedAt: _killedAt, killReason: _killReason, ...rest } = first!;
    const project = { ...rest, id: 'e2e-signed', name: 'E2E Signed Film', stage: 'business-case', gateNumber: 2, status: 'active' };
    expect((await ann.request.post('/api/dal/projects', { data: project })).status()).toBe(201);
    const at = '2026-12-20T09:00:00.000Z';
    const review = {
      id: 'e2e-signed-g2', projectId: 'e2e-signed', gateNumber: 2, reviewDate: '2026-12-20', decision: 'go', rationale: 'Three converters asked for it.',
      attendees: ['Lee', 'Kim'].map((name) => ({ id: name, name, role: 'Gatekeeper', signedOff: false })), deliverables: [], mustMeet: [], shouldMeet: [], createdAt: at, updatedAt: at,
    };
    expect((await ann.request.post('/api/dal/gate-reviews', { data: review })).status()).toBe(201);
    const signedOff = async () =>
      (await get<(typeof review)[]>('gate-reviews?projectId=e2e-signed'))[0]!.attendees.map(({ signedOff: signed }) => signed);

    for (const page of [ann, bob]) {
      await page.goto('/pipeline/e2e-signed');
      await page.getByRole('button', { name: 'Expand review details' }).click();
    }
    await ann.getByRole('checkbox', { name: 'Lee sign-off' }).click();
    await expect.poll(signedOff).toEqual([true, false]);
    await bob.getByRole('checkbox', { name: 'Kim sign-off' }).click();
    await expect(bob.getByText('Someone else changed the Gate 2 review, so your change was not saved. Their version is shown.')).toBeVisible();
    await expect(bob.getByRole('checkbox', { name: 'Lee sign-off' })).toBeChecked();
    expect(await signedOff()).toEqual([true, false]);
    await bob.getByRole('checkbox', { name: 'Kim sign-off' }).click();
    await expect.poll(signedOff).toEqual([true, true]);

    for (const page of [ann, bob]) {
      await page.goto('/pipeline/e2e-signed/financials');
      await expect(page.getByLabel('Launch estimate (C, $)')).toBeVisible();
    }
    const costs = async () => {
      const { financials } = await get<{ financials: { commercializationCost: number; validationCost: number } }>('projects/e2e-signed');
      return [financials.commercializationCost, financials.validationCost];
    };
    await ann.getByLabel('Launch estimate (C, $)').fill('910,000');
    await ann.keyboard.press('Tab');
    await expect.poll(async () => (await costs())[0]).toBe(910_000);
    await bob.getByLabel('Testing estimate (V, $)').fill('450,000');
    await bob.keyboard.press('Tab');
    await expect.poll(costs).toEqual([910_000, 450_000]);
    await expect(bob.getByLabel('Launch estimate (C, $)')).toHaveValue('910,000');
    await expect(bob.getByText(/Someone else changed “E2E Signed Film”/)).toHaveCount(0);

    expect((await ann.request.delete('/api/dal/projects/e2e-signed')).status()).toBe(200);
    await Promise.all(contexts.map((context) => context.close()));
  });

  test('two directors: the second to save is told, keeps what was typed, and overwrites nothing', async ({ browser }) => {
    if (!ownerSession) throw new Error('runs after the invite test, which keeps the session');
    const contexts = await Promise.all([ownerSession, ownerSession].map((storageState) => browser.newContext({ storageState })));
    const [ann, bob] = await Promise.all(contexts.map((context) => context.newPage()));
    if (!ann || !bob) throw new Error('no pages');
    await keepOutOfDate(bob);
    const get = async <T,>(path: string): Promise<T> => (await ann.request.get(`/api/dal/${path}`)).json();
    const changed = (page: Page, name: string) => page.getByText(`Someone else changed ${name}, so your change was not saved. Their version is shown.`);

    // Shared settings.
    for (const page of [ann, bob]) {
      await page.goto('/settings');
      await expect(page.getByLabel('NPVI lookback (years)')).toBeVisible();
    }
    await ann.getByLabel('Annual portfolio revenue ($)').fill('50000000');
    await ann.getByRole('button', { name: 'Save' }).click();
    await expect(ann.getByText('Settings saved')).toBeVisible();
    await bob.getByLabel('NPVI lookback (years)').fill('7');
    await bob.getByRole('button', { name: 'Save' }).click();
    await expect(changed(bob, 'the portfolio settings')).toBeVisible();
    await bob.getByRole('button', { name: 'Save' }).click();
    await expect(bob.getByText('Settings saved')).toBeVisible();
    expect(await get('portfolio')).toMatchObject({ settings: { portfolioRevenue: 50_000_000, npviLookbackYears: 7 } });

    // One idea, promoted by both: one project.
    const at = new Date().toISOString();
    const idea = { id: 'e2e-idea', title: 'E2E Twice Promoted', description: 'A grade.', submittedBy: 'Lee', submittedAt: at, status: 'under-review', createdAt: at, updatedAt: at };
    expect((await ann.request.post('/api/dal/ideas', { data: idea })).status()).toBe(201);
    for (const page of [ann, bob]) {
      await page.goto('/ideas');
      await page.getByRole('button', { name: 'Continue Review' }).click();
    }
    await ann.getByRole('dialog').getByRole('button', { name: 'Promote to Project' }).click();
    await expect(ann.getByText('Idea promoted to pipeline')).toBeVisible();
    await bob.getByRole('dialog').getByRole('button', { name: 'Promote to Project' }).click();
    await expect(changed(bob, '“E2E Twice Promoted”')).toBeVisible();
    await bob.getByRole('dialog').getByRole('button', { name: 'Promote to Project' }).click();
    await expect(bob.getByText('This idea is already a project')).toBeVisible();
    const projects = (await get<{ id: string; name: string }[]>('projects')).filter(({ name }) => name === 'E2E Twice Promoted');
    expect(projects).toHaveLength(1);

    // The project's edit form: a failing server costs no word, and another field merges.
    const path = `/pipeline/${projects[0]!.id}`;
    for (const page of [ann, bob]) {
      await page.goto(path);
      await page.getByRole('button', { name: 'Edit project' }).click();
    }
    const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true }).click();
    await ann.getByLabel('Lead').fill('Ann');
    await save(ann);
    await expect(ann.getByText('Project updated')).toBeVisible();
    const evidence = bob.getByLabel('What customers said or did, with who and when');
    await evidence.fill('Six customers, visited in person.');
    await bob.route('**/api/dal/projects/*', (route) => (route.request().method() === 'PATCH' ? route.fulfill({ status: 500, body: '{}' }) : route.continue()));
    await save(bob);
    await expect(bob.getByRole('alert').filter({ hasText: '“E2E Twice Promoted” could not be saved.' })).toBeVisible();
    await expect(evidence).toHaveValue('Six customers, visited in person.');
    await bob.unroute('**/api/dal/projects/*');
    await save(bob);
    await expect(bob.getByText('Project updated')).toBeVisible();
    expect(await get(`projects/${projects[0]!.id}`)).toMatchObject({ lead: 'Ann', vocEvidenceNotes: 'Six customers, visited in person.' });

    // An answer lost after the server had stored the save.
    await bob.goto(`${path}/financials`);
    await bob.route('**/api/dal/projects/*', async (route) => {
      if (route.request().method() !== 'PATCH') return route.continue();
      await route.fetch();
      await route.abort();
    });
    await bob.getByLabel('Development estimate (D, $)').fill('810,000');
    await bob.keyboard.press('Tab');
    await expect.poll(async () => (await get<{ financials: { devCost: number } }>(`projects/${projects[0]!.id}`)).financials.devCost).toBe(810_000);
    await bob.waitForTimeout(500);
    await bob.unroute('**/api/dal/projects/*');
    await bob.getByLabel('Testing estimate (V, $)').fill('220,000');
    await bob.keyboard.press('Tab');
    await expect
      .poll(async () => (await get<{ financials: { devCost: number; validationCost: number } }>(`projects/${projects[0]!.id}`)).financials)
      .toMatchObject({ devCost: 810_000, validationCost: 220_000 });
    await expect(bob.getByText(/could not be saved|Someone else/)).toHaveCount(0);

    expect((await ann.request.delete(`/api/dal/projects/${projects[0]!.id}`)).status()).toBe(200);
    await Promise.all(contexts.map((context) => context.close()));
  });

  test("a colleague's change shows without a reload, and never moves what someone is in the middle of", async ({ browser }) => {
    if (!ownerSession) throw new Error('runs after the invite test, which keeps the session');
    const contexts = await Promise.all([ownerSession, ownerSession].map((storageState) => browser.newContext({ storageState })));
    const [ann, bob] = await Promise.all(contexts.map((context) => context.newPage()));
    if (!ann || !bob) throw new Error('no pages');
    const url = '/api/dal/projects/e2e-live';
    interface Stored { name: string; lead: string; updatedAt: string; financials: Record<string, unknown> }
    const stored = async (): Promise<Stored> => (await ann.request.get(url)).json();
    /** Ann's change, as her own page would store it. */
    const annStores = async (change: (project: Stored) => Partial<Stored>) => {
      const project = await stored();
      const data = { ...project, ...change(project), updatedAt: new Date().toISOString() };
      expect((await ann.request.patch(url, { data, headers: { 'x-base-version': project.updatedAt } })).status()).toBe(200);
    };
    const [first] = await (await ann.request.get('/api/dal/projects')).json();
    const { killedAt: _killedAt, killReason: _killReason, ...rest } = first;
    const project = { ...rest, id: 'e2e-live', name: 'E2E Live Film', stage: 'business-case', gateNumber: 2, status: 'active', updatedAt: new Date().toISOString() };
    expect((await ann.request.post('/api/dal/projects', { data: project })).status()).toBe(201);
    const errors: string[] = [];
    bob.on('pageerror', (error) => errors.push(error.message));

    // At rest: her number is there.
    await bob.goto('/pipeline/e2e-live/financials');
    const launch = bob.getByLabel('Launch estimate (C, $)');
    await expect(launch).toBeVisible();
    await annStores(({ financials }) => ({ financials: { ...financials, commercializationCost: 910_000 } }));
    await expect.poll(async () => (await look(bob), launch.inputValue())).toBe('910,000');

    // Typing in the field she changes: his text stands, no check leaves the page, and his save is refused.
    const testing = bob.getByLabel('Testing estimate (V, $)');
    await testing.fill('450,000');
    await annStores(({ financials }) => ({ financials: { ...financials, validationCost: 440_000 } }));
    let checks = 0;
    bob.on('request', (request) => (checks += request.url().endsWith('/api/dal/versions') ? 1 : 0));
    await look(bob);
    await bob.waitForTimeout(1_000);
    expect(checks).toBe(0);
    await expect(testing).toHaveValue('450,000');
    await bob.keyboard.press('Tab');
    await expect(bob.getByText('Someone else changed “E2E Live Film”, so your change was not saved. Their version is shown.')).toBeVisible();
    await expect(testing).toHaveValue('440,000');
    expect((await stored()).financials).toMatchObject({ validationCost: 440_000 });

    // In the edit form too: hers is named beside his, and the server keeps hers.
    await bob.goto('/pipeline/e2e-live');
    await bob.getByRole('button', { name: 'Edit project' }).click();
    await bob.getByLabel('Lead').fill('Bob');
    await annStores(() => ({ lead: 'Ann' }));
    await look(bob);
    await bob.waitForTimeout(1_000);
    await expect(bob.getByLabel('Lead')).toHaveValue('Bob');
    await bob.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(bob.getByRole('alert').filter({ hasText: 'someone else changed the same fields' })).toContainText('Ann');
    expect((await stored()).lead).toBe('Ann');
    await bob.getByRole('button', { name: 'Cancel', exact: true }).click();

    // A read that fails moves nothing; the next one shows it.
    await bob.route('**/api/dal/projects', (route) => route.fulfill({ status: 500, body: '{}' }));
    await annStores(() => ({ name: 'E2E Renamed Live Film' }));
    const failed = bob.waitForResponse((response) => response.url().endsWith('/api/dal/projects') && response.status() === 500);
    await look(bob);
    await failed;
    await expect(bob.getByRole('heading', { level: 1, name: 'E2E Live Film' })).toBeVisible();
    await expect(bob.getByText(/could not be loaded/)).toHaveCount(0);
    await bob.unroute('**/api/dal/projects');
    await expect.poll(async () => (await look(bob), bob.getByRole('heading', { level: 1 }).innerText())).toBe('E2E Renamed Live Film');

    // Deleted: the page says what a reload would.
    expect((await ann.request.delete(url)).status()).toBe(200);
    await expect.poll(async () => (await look(bob), bob.getByText('Project not found').count())).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await Promise.all(contexts.map((context) => context.close()));
  });

  test('a password link sets a new password once, ends the old session, and leads back in', async ({ browser }) => {
    if (!ownerSession || !evaluatorSession) throw new Error('runs after the invite test, which keeps both sessions');
    const contexts = await Promise.all([ownerSession, evaluatorSession].map((storageState) => browser.newContext({ storageState })));
    const [director, member] = await Promise.all(contexts.map((context) => context.newPage()));
    if (!director || !member) throw new Error('no pages');

    await director.goto('/settings');
    await director.getByRole('tab', { name: 'Team' }).click();
    const panel = director.getByRole('tabpanel');
    await expect(panel.getByText('Add a second director')).toBeVisible();
    await panel.getByRole('button', { name: 'Password Link for E2E Evaluator' }).click();
    const field = panel.getByLabel(/^Password link for E2E Evaluator/);
    await expect(field).toHaveValue(/\/reset-password\?token=/);
    const link = await field.inputValue();

    // In the member's own browser, still signed in: only the password is forgotten.
    const newPassword = `${PASSWORD}-new`;
    await member.goto(link);
    await member.getByLabel('New password').fill(newPassword);
    await member.getByRole('button', { name: 'Reset Password' }).click();
    await expect(member).toHaveURL(/\/sign-in$/);
    expect(await (await member.request.get('/api/auth/get-session')).json()).toBeNull();

    // One sign-in only: they are rate limited, and the tests after this one need theirs.
    await member.getByLabel('Email').fill('evaluator@example.test');
    await member.getByLabel('Password').fill(newPassword);
    await member.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(member).toHaveURL(/\/dashboard/);
    evaluatorSession = await member.context().storageState();

    await member.goto(link);
    await expect(member.getByRole('heading', { level: 1, name: 'This link is not valid.' })).toBeVisible();
    await expect(member.getByRole('button', { name: 'Reset Password' })).toHaveCount(0);
    await Promise.all(contexts.map((context) => context.close()));
  });

  test("a director's portfolio revenue and gridlock threshold reach every member's browser", async ({ browser }) => {
    if (!ownerSession || !evaluatorSession) throw new Error('runs after the invite test, which keeps both sessions');
    const director = await browser.newContext({ storageState: ownerSession });
    const page = await director.newPage();
    await page.goto('/settings');
    await expect(page.getByText(/experimental preview/)).toHaveCount(1);
    await page.getByLabel('Annual portfolio revenue ($)').fill('75000000');
    await page.getByLabel('Gridlock threshold (open projects)').fill('14');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Settings saved')).toBeVisible();
    await director.close();

    const member = await browser.newContext({ storageState: evaluatorSession });
    const memberPage = await member.newPage();
    await memberPage.goto('/settings');
    await expect(memberPage.getByLabel('Annual portfolio revenue ($)')).toHaveValue('75,000,000');
    await expect(memberPage.getByLabel('Gridlock threshold (open projects)')).toHaveValue('14');
    await member.close();
  });

  test('a token reads the portfolio for a program and an agent, with the numbers on screen, until it is revoked', async ({ browser, playwright, baseURL }) => {
    if (!evaluatorSession) throw new Error('runs after the invite test, which keeps the session');
    // Not a director: every member may read, so every member may make a token.
    const context = await browser.newContext({ storageState: evaluatorSession });
    const page = await context.newPage();
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'API', exact: true }).click();
    await page.getByLabel('Name', { exact: true }).fill('E2E reports');
    await page.getByRole('button', { name: 'Create token' }).dblclick();
    const token = await page.getByLabel(/^Token for E2E reports/).inputValue();
    const row = page.getByRole('table', { name: 'Your tokens' }).getByRole('row', { name: /E2E reports/ });
    await expect(row).toHaveCount(1);

    // A program of its own: no cookie, only the token.
    const program = await playwright.request.newContext({ baseURL: baseURL!, extraHTTPHeaders: { authorization: `Bearer ${token}` } });
    const answer = await program.get('/api/v1/projects');
    expect(answer.status()).toBe(200);
    const { projects } = (await answer.json()) as { projects: { name: string; status: string; ecv: number | null }[] };
    expect(projects.length).toBeGreaterThan(1);
    const agent = await program.post('/api/mcp', {
      headers: { accept: 'application/json, text/event-stream' },
      data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_projects', arguments: {} } },
    });
    for (const { name } of projects) expect(await agent.text()).toContain(name);

    await page.goto('/pipeline');
    const open = projects.filter(({ status }) => status !== 'killed' && status !== 'completed');
    await expect(page.locator('tbody tr')).toHaveCount(open.length);
    for (const { name, ecv } of open) {
      const cells = page.locator('tbody tr').filter({ has: page.getByRole('link', { name, exact: true }) }).getByRole('cell');
      await expect(cells.nth(7), name).toContainText(ecv === null ? '—' : formatCurrencyShort(ecv));
    }

    await page.goto('/settings');
    await page.getByRole('tab', { name: 'API', exact: true }).click();
    await row.getByRole('button', { name: 'Revoke E2E reports' }).click();
    await expect(row).toHaveCount(0);
    expect((await program.get('/api/v1/projects')).status()).toBe(401);
    expect((await program.post('/api/mcp', { data: {} })).status()).toBe(401);
    await program.dispose();
    await context.close();
  });

  test("an agent adds a risk with a director's token, it shows on a colleague's open page, and Undo takes it out there too", async ({ browser, playwright, baseURL }) => {
    if (!ownerSession || !evaluatorSession) throw new Error('runs after the invite test, which keeps both sessions');
    const contexts = await Promise.all([ownerSession, evaluatorSession].map((storageState) => browser.newContext({ storageState })));
    const [director, colleague] = await Promise.all(contexts.map((context) => context.newPage()));
    if (!director || !colleague) throw new Error('no pages');
    const [first] = await (await director.request.get('/api/dal/projects')).json();
    expect((await director.request.post('/api/dal/projects', { data: { ...first, id: 'e2e-agent', name: 'E2E Agent Film', risks: [] } })).status()).toBe(201);

    await director.goto('/settings');
    await director.getByRole('tab', { name: 'API', exact: true }).click();
    await director.getByLabel('Name', { exact: true }).fill('E2E agent');
    await director.getByRole('radio', { name: 'Read and change' }).click();
    await director.getByRole('button', { name: 'Create token' }).click();
    const token = await director.getByLabel(/^Token for E2E agent/).inputValue();
    await expect(director.getByRole('row', { name: /^E2E agent/ })).toContainText('Read and change');
    await expect(director.getByRole('region', { name: 'Changed by agents' })).toHaveCount(0);

    await colleague.goto('/pipeline/e2e-agent');
    await expect(colleague.getByRole('heading', { level: 1, name: 'E2E Agent Film' })).toBeVisible();
    const program = await playwright.request.newContext({ baseURL: baseURL!, extraHTTPHeaders: { authorization: `Bearer ${token}`, accept: 'application/json, text/event-stream' } });
    const risk = { project: 'E2E Agent Film', title: 'The resin supplier closes', category: 'supply', likelihood: 'medium', impact: 'high' };
    const addRisk = async () => (await program.post('/api/mcp', { data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'add_risk', arguments: risk } } })).text();
    expect(await addRisk()).toContain('"repeated":false');
    expect(await addRisk()).toContain('"repeated":true');

    // The colleague's page takes it in without a reload; an evaluator gets no Undo.
    const added = colleague.getByRole('listitem').filter({ hasText: 'Added through E2E agent' });
    await expect.poll(async () => (await look(colleague), added.count())).toBe(1);
    const theirs = colleague.getByRole('region', { name: 'Changed by agents' });
    await expect(theirs).toContainText('E2E agent, for E2E Owner');
    await expect(theirs.getByRole('button')).toHaveCount(0);

    await director.goto('/pipeline/e2e-agent');
    const list = director.getByRole('region', { name: 'Changed by agents' });
    await list.getByRole('button', { name: 'Undo: Added the risk “The resin supplier closes”' }).click();
    await expect(list).toContainText('Undone by E2E Owner');
    await expect(director.getByText('Added through E2E agent')).toHaveCount(0);
    await expect.poll(async () => (await look(colleague), added.count())).toBe(0);
    await expect(theirs).toContainText('Undone by E2E Owner');

    // A page keeps to the gates; the server holds any other program with a session to them too.
    const stored = await (await director.request.get('/api/dal/projects/e2e-agent')).json();
    const [stage, gateNumber] = stored.stage === 'discovery' ? ['development', 3] : ['discovery', 1];
    const jump = await director.request.patch('/api/dal/projects/e2e-agent', { data: { ...stored, stage, gateNumber, updatedAt: new Date().toISOString() }, headers: { 'x-base-version': stored.updatedAt } });
    expect([jump.status(), await jump.json()]).toEqual([400, { error: 'Moving to that stage takes a gate decision.' }]);

    expect((await director.request.delete('/api/dal/projects/e2e-agent')).status()).toBe(200);
    await program.dispose();
    await Promise.all(contexts.map((context) => context.close()));
  });

  test("a director changes a member's role, then removes them, and their session ends", async ({ browser }) => {
    if (!ownerSession || !evaluatorSession) throw new Error('runs after the invite test, which keeps both sessions');
    const director = await browser.newContext({ storageState: ownerSession });
    const page = await director.newPage();
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Team' }).click();
    const members = page.getByRole('table', { name: 'Members' });
    await expect(members.getByRole('row', { name: /E2E Evaluator/ })).toContainText('evaluator@example.test');
    await expect(members.getByRole('row', { name: /\(you\)/ })).toContainText(OWNER);

    await members.getByRole('combobox', { name: 'Role for E2E Evaluator' }).click();
    await page.getByRole('option', { name: 'Viewer' }).click();
    await expect(page.getByText('E2E Evaluator is now Viewer')).toBeVisible();
    const member = await browser.newContext({ storageState: evaluatorSession });
    expect(await (await member.request.get('/api/auth/get-session')).json()).toHaveProperty('user.role', 'viewer');

    await members.getByRole('button', { name: 'Remove E2E Evaluator' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove member' }).click();
    await expect(members.getByRole('row', { name: /E2E Evaluator/ })).toHaveCount(0);
    expect(await (await member.request.get('/api/auth/get-session')).json()).toBeNull();
    await member.close();
    await director.close();
  });

  test("a director replaces the team's data, reloads, and still puts it back", async ({ browser }) => {
    if (!ownerSession) throw new Error('runs after the invite test, which keeps the session');
    const director = await browser.newContext({ storageState: ownerSession });
    const page = await director.newPage();
    const projects = async () => ((await (await page.request.get('/api/dal/projects')).json()) as { id: string; updatedAt: string }[]).map(({ id, updatedAt }) => `${id} ${updatedAt}`).sort();
    const before = await projects();
    expect(before.length).toBeGreaterThan(1);
    const dataManagement = () => page.getByRole('tab', { name: 'Data Management' }).click();
    const dialog = page.getByRole('alertdialog');

    await page.goto('/settings');
    await dataManagement();
    await page.getByTestId('import-csv-file-input').setInputFiles({ name: 'other.csv', mimeType: 'text/csv', buffer: Buffer.from('name\nFrom a spreadsheet') });
    await dialog.getByRole('button', { name: "Replace the team's data" }).click();
    await expect(page.getByText(/^Imported/)).toBeVisible();
    expect(await projects()).toHaveLength(1);

    await page.reload();
    await dataManagement();
    await expect(page.getByText(new RegExp(`^${before.length} projects, replaced by other\\.csv on `))).toBeVisible();
    await page.getByRole('button', { name: 'Put Back' }).click();
    await dialog.getByRole('button', { name: 'Put it back' }).click();
    await expect(page.getByText(/^Previous data is back/)).toBeVisible();
    expect(await projects()).toEqual(before);
    await director.close();
  });

  test('a director can save, export and restore two years of monthly reviews for 300 projects', async ({ browser }) => {
    test.setTimeout(90_000);
    if (!ownerSession) throw new Error('runs after the invite test, which keeps the session');
    const director = await browser.newContext({ storageState: ownerSession });
    try {
      await checkLargeHistory(await director.newPage(), true);
    } finally {
      await director.close();
    }
  });

  test('two-factor: enable it with a code, sign out, and sign in with a code back to where it was going', async ({ page }) => {
    await signIn(page, OWNER);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/auth/mfa-setup');
    await page.getByRole('button', { name: /Two-Factor Authentication/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Current password').fill(PASSWORD);
    await dialog.getByRole('button', { name: 'Generate Secret' }).click();
    // A QR code to scan, beside the secret to type.
    await expect(dialog.getByRole('img', { name: 'QR code for your authenticator app' })).toBeVisible();
    const secret = (await dialog.getByText('TOTP Secret', { exact: true }).locator('xpath=following-sibling::p').textContent()) ?? '';
    expect(secret).toMatch(/^[A-Z2-7]+=*$/);
    await dialog.getByLabel('Verification Code').fill(totp(secret));
    await dialog.getByRole('button', { name: 'Verify & Enable' }).click();
    await expect(dialog.getByRole('heading', { name: 'Save Your Backup Codes' })).toBeVisible();

    await page.goto('/dashboard');
    await page.getByRole('button', { name: /account menu/ }).click();
    await page.getByRole('menuitem', { name: 'Sign Out' }).click();
    await expect(page).toHaveURL(/\/sign-in/);

    await signIn(page, OWNER, '/sign-in?callbackUrl=%2Fpipeline');
    await expect(page).toHaveURL(/\/sign-in\/two-factor\?callbackUrl=%2Fpipeline/);
    await page.getByLabel('Authenticator code').fill(totp(secret));
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page).toHaveURL(/\/pipeline/);

    // The page says two-factor is on; new backup codes replace the old ones, and it turns off.
    await page.goto('/auth/mfa-setup');
    await expect(page.getByText('Two-factor authentication is on')).toBeVisible();
    await page.getByRole('button', { name: 'New Backup Codes' }).click();
    const codes = page.getByRole('dialog');
    await codes.getByLabel('Current password').fill(PASSWORD);
    await codes.getByRole('button', { name: 'Make New Codes' }).click();
    await expect(codes.getByRole('heading', { name: 'Save Your New Backup Codes' })).toBeVisible();
    await expect(codes.getByText(/^[a-z2-9]{5}-[a-z2-9]{5}$/)).toHaveCount(10);
    await codes.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Turn Off Two-Factor Authentication' }).click();
    const off = page.getByRole('dialog');
    await off.getByLabel('Current password').fill(PASSWORD);
    await off.getByRole('button', { name: 'Turn Off' }).click();
    await expect(page.getByText('Two-factor authentication is off')).toBeVisible();
  });
});
