import { test, expect, type Page } from '@playwright/test';

import { loadCooperCaseStudies } from './demo-data';

const PROJECT_NAME = 'E2E Persistence Check';

interface StoredProject {
  id: string;
  name: string;
  stage: string;
  gateNumber: number;
}

async function storedProjects(page: Page): Promise<StoredProject[]> {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem('prismos-prism-projects') ?? '[]') as StoredProject[],
  );
}

async function storedProject(page: Page, id: string): Promise<StoredProject | undefined> {
  return (await storedProjects(page)).find((p) => p.id === id);
}

/** The sample company's objectives and bucket targets go with its projects. */
async function expectDefaultsAfterReset(page: Page): Promise<void> {
  await page.goto('/portfolio');
  await expect(page.getByRole('heading', { name: 'No Objectives Yet' })).toBeVisible();
  await expect(page.getByRole('figure', { name: /Have No Project Behind/ })).toHaveCount(0);
  const settings = await page.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('prismos-prism-portfolio') ?? '{}') as { settings: { strategicBuckets: { name: string }[] } })
        .settings,
  );
  expect(settings).not.toHaveProperty('okrs');
  expect(settings.strategicBuckets.map(({ name }) => name)).toEqual(['Incremental', 'Adjacent', 'Transformational', 'Radical']);
  expect(await storedObjectiveIds(page)).toEqual([]);
}

async function storedObjectiveIds(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (JSON.parse(localStorage.getItem('prismos-objectives') ?? '[]') as { id: string }[]).map((o) => o.id),
  );
}

test.describe('Persistence', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('an added project is saved once and survives a reload', { tag: '@engines' }, async ({ page }) => {
    await page.goto('/pipeline');
    await page.getByRole('button', { name: 'Add Project' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Project name').fill(PROJECT_NAME);
    await dialog.getByPlaceholder('Lead name').fill('E2E Lead');
    await dialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
    await dialog.getByPlaceholder('Project summary and objectives').fill('Checks that a new project is stored once.');
    await dialog.getByRole('button', { name: 'Add Project' }).click();
    await expect(dialog).toBeHidden();
    // Reloading while the new project's page is on its way would race two navigations.
    await expect(page.getByRole('heading', { level: 1, name: PROJECT_NAME })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: PROJECT_NAME })).toBeVisible();
    const matches = (await storedProjects(page)).filter((p) => p.name === PROJECT_NAME);
    expect(matches).toHaveLength(1);
  });

  test('Start Fresh stays empty after a reload', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Start Fresh' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Start fresh' }).click();
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeHidden();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeHidden();
    expect(await storedProjects(page)).toEqual([]);
  });

  test('Start Fresh drops the sample company\'s OKRs and bucket targets', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Start Fresh' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Start fresh' }).click();
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeHidden();

    await expectDefaultsAfterReset(page);
  });

  test('Clear All drops the sample company\'s OKRs and bucket targets', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Data Management' }).click();
    await page.getByTestId('clear-all-btn').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Yes, clear everything' }).click();
    await expect(page.getByText('All portfolio data cleared')).toBeVisible();

    await expectDefaultsAfterReset(page);
  });

  test('a browser saved with OKRs in the portfolio settings moves them to objectives once', async ({ page }) => {
    await page.goto('/portfolio');
    await expect(page.getByRole('figure', { name: '“Qualify faster” Has No Project Behind It' })).toBeVisible();
    // Rewind storage to before objectives were records: the OKRs sit in the portfolio settings.
    await page.evaluate(() => {
      const objectives = JSON.parse(localStorage.getItem('prismos-objectives') ?? '[]') as {
        id: string;
        title: string;
        keyResults: { title: string }[];
      }[];
      const portfolio = JSON.parse(localStorage.getItem('prismos-prism-portfolio') ?? '{}') as { settings: object };
      const okrs = objectives.map((o) => ({ id: o.id, objective: o.title, keyResults: o.keyResults.map((kr) => kr.title) }));
      localStorage.setItem('prismos-prism-portfolio', JSON.stringify({ ...portfolio, settings: { ...portfolio.settings, okrs } }));
      localStorage.removeItem('prismos-objectives');
    });

    for (const _ of [1, 2]) {
      await page.reload();
      await expect(page.getByRole('figure', { name: '“Qualify faster” Has No Project Behind It' })).toBeVisible();
      expect(await storedObjectiveIds(page)).toEqual(['okr-circular', 'okr-electrify', 'okr-healthcare', 'okr-speed']);
      const settings = await page.evaluate(
        () => (JSON.parse(localStorage.getItem('prismos-prism-portfolio') ?? '{}') as { settings: object }).settings,
      );
      expect(settings).not.toHaveProperty('okrs');
    }
  });

  test('Start Fresh asks first, and Load Sample Data brings the demo back', { tag: '@engines' }, async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Start Fresh' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('heading', { name: 'Start fresh with an empty portfolio?' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Start fresh' }).click();
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeHidden();
    expect(await storedProjects(page)).toEqual([]);

    await page.getByRole('button', { name: 'Load Sample Data' }).click();

    await expect(page.getByText('Sample data: Specialty Materials.')).toBeVisible();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    expect(await storedProjects(page)).toHaveLength(11);
  });

  test('a corrupt projects key shows the banner and is never saved over', async ({ page }) => {
    const raw = '[{"id":"half a projec';
    const storedRaw = () => page.evaluate(() => localStorage.getItem('prismos-prism-projects'));
    const banner = page.getByRole('alert').filter({ hasText: 'Saved projects could not be read' });
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
    await page.evaluate((value) => localStorage.setItem('prismos-prism-projects', value), raw);

    await page.goto('/pipeline');
    await expect(banner).toBeVisible();
    await page.getByRole('button', { name: 'Add Project' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Project name').fill(PROJECT_NAME);
    await dialog.getByPlaceholder('Lead name').fill('E2E Lead');
    await dialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
    await dialog.getByPlaceholder('Project summary and objectives').fill('Must not be saved over the unread value.');
    await dialog.getByRole('button', { name: 'Add Project' }).click();
    // The save is refused, so the form keeps what was typed and nothing says it was added.
    await expect(page.getByText(`“${PROJECT_NAME}” could not be saved.`)).toBeVisible();
    await expect(page.getByText('Project added')).toHaveCount(0);
    await expect(dialog.getByPlaceholder('Project name')).toHaveValue(PROJECT_NAME);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(banner).toBeVisible();
    expect(await storedRaw()).toBe(raw);

    // Reset asks first, and Cancel keeps the unread value.
    await banner.getByRole('button', { name: 'Reset projects' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Delete the saved projects?' });
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    expect(await storedRaw()).toBe(raw);

    await banner.getByRole('button', { name: 'Reset projects' }).click();
    await confirm.getByRole('button', { name: 'Delete and reset' }).click();
    // While the dialog is open the banner is outside the accessibility tree: wait for the reset itself.
    await expect.poll(storedRaw).toBe('[]');
    await expect(banner).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  });

  // NovaBind is stored at the business-case stage, gate 2.
  test('editing only the description keeps the gate', async ({ page }) => {
    await loadCooperCaseStudies(page);
    await page.goto('/pipeline/proj-novabind');
    await page.getByRole('button', { name: 'Edit project' }).click();
    await page.locator('#edit-description').fill('Edited description only.');
    await page.getByRole('button', { name: 'Save' }).click();

    await page.reload();
    await expect(page.getByText('Edited description only.')).toBeVisible();
    expect(await storedProject(page, 'proj-novabind')).toMatchObject({ stage: 'business-case', gateNumber: 2 });
  });

  test('the LCA status saves, survives a reload and reaches the one-pager', { tag: '@engines' }, async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'Edit project' }).click();
    await page.getByRole('radiogroup', { name: 'LCA status' }).getByRole('radio', { name: 'Full', exact: true }).click();
    await page.getByRole('button', { name: 'Save' }).click();

    await page.reload();
    await expect(page.getByText('LCA status', { exact: true }).locator('xpath=following-sibling::dd[1]')).toHaveText('Full');
    expect(await storedProject(page, 'proj-hffr-pa6')).toMatchObject({ lcaStatus: 'full' });
    await page.goto('/pipeline/proj-hffr-pa6/one-pager');
    await expect(page.getByText('LCA status', { exact: true }).locator('xpath=following-sibling::dd[1]')).toHaveText('Full');
  });

  test('the stage crosses a gate only through a Go, which moves the gate with it', { tag: '@engines' }, async ({ page }) => {
    await loadCooperCaseStudies(page);
    await page.goto('/pipeline/proj-novabind');
    await page.getByRole('button', { name: 'Edit project' }).click();
    await page.getByRole('combobox').filter({ hasText: 'Business Case' }).click();
    await expect(page.getByRole('option')).toHaveText(['Business Case']);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 3 Review' });
    await dialog.getByRole('button', { name: 'All met' }).click();
    await dialog.getByRole('radio', { name: 'Go', exact: true }).click();
    await dialog.getByLabel('Next gate date').fill('2027-03-01');
    await dialog.getByLabel(/Rationale/).fill('Business case approved.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByText('Gate 3: Go. Now in Development.')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Edit project' })).toBeVisible();
    expect(await storedProject(page, 'proj-novabind')).toMatchObject({
      stage: 'development',
      gateNumber: 3,
      nextGateDate: '2027-03-01',
    });
  });

  test('demo ECVs come from the formulas, and Gate 1 shows none', async ({ page }) => {
    await loadCooperCaseStudies(page);
    await page.goto('/pipeline/proj-robo-picker');
    const summary = page.getByRole('region', { name: 'Summary' });
    await expect(summary.getByText('$1.1M', { exact: true })).toBeVisible();

    await page.goto('/pipeline/proj-flexseal-360');
    await expect(summary.getByText('Too early at Gate 1')).toBeVisible();
    await expect(summary.getByText(/\$/)).toHaveCount(0);
  });
});
