import { test, expect, type Page } from '@playwright/test';
import { PRISM_CRITERIA } from '../modules/prism/model/prism-criteria';
import { collectErrors } from './page-errors';

// All-6 scorecard: the criterion weights sum to 10, so the total is 60.0 and
// the default lookup model gives Ps 48.9%, shown as 49%.

interface StoredProject {
  id: string;
  name: string;
  prismEvaluations: Array<{
    raters: Array<{ id: string; name: string }>;
    calculations: { totalScore: number | null };
    raterScores: Array<{ raterId: string; criterionScores: Array<{ subFactorScores: Array<{ score: number }> }> }>;
  }>;
}

async function addProject(page: Page, name: string): Promise<string> {
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add Project' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('Project name').fill(name);
  await dialog.getByPlaceholder('Lead name').fill('E2E Lead');
  await dialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
  await dialog.getByPlaceholder('Project summary and objectives').fill('Scored by the PRISM e2e.');
  await dialog.getByRole('button', { name: 'Add Project' }).click();
  await expect(dialog).toBeHidden();
  // The new project's page opens; a test that goes elsewhere before it has would race two navigations.
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  const project = (await storedProjects(page)).find((p) => p.name === name);
  expect(project).toBeDefined();
  return project!.id;
}

async function storedProjects(page: Page): Promise<StoredProject[]> {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem('prismos-prism-projects') ?? '[]') as StoredProject[],
  );
}

/** Opens every criterion of the card on screen and gives all 20 sub-factors one score. */
async function scoreWholeCard(page: Page, score: number) {
  // count() does not wait: let the form render before counting closed criteria.
  await expect(page.getByText('0 of 7 scored')).toBeVisible();
  const closed = page.getByRole('button', { name: /Weight \d+%/, expanded: false });
  while ((await closed.count()) > 0) await closed.first().click();
  const groups = page.getByRole('toolbar', { name: / score$/ });
  await expect(groups).toHaveCount(20);
  for (const group of await groups.all()) await group.getByRole('button', { name: `Score ${score} of 10` }).click();
}

async function averagePs(page: Page): Promise<string> {
  await page.goto('/portfolio');
  // The value follows the KPI card's label row.
  const value = page.getByText('Average Ps').locator('xpath=../following-sibling::p[1]');
  await expect(value).toBeVisible();
  return value.innerText();
}

/** An AI-PRISM answer scoring every sub-factor the same, with any other sections. */
function aiAnswer(score: number, sections: object = {}): string {
  const ids = PRISM_CRITERIA.flatMap((c) => c.subFactors.map((sf) => sf.id));
  return JSON.stringify({ scores: Object.fromEntries(ids.map((id) => [id, score])), ...sections });
}

async function addAiRun(page: Page, model: string, score: number, sections: object = {}) {
  await page.getByRole('tabpanel', { name: 'Group' }).getByRole('button', { name: 'Add AI Rater' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Paste AI JSON response').fill(aiAnswer(score, sections));
  await expect(dialog.getByRole('button', { name: 'Add AI Rater' })).toBeDisabled();
  await dialog.getByLabel('Model').fill(model);
  await dialog.getByRole('button', { name: 'Add AI Rater' }).click();
  await expect(dialog).toBeHidden();
}

function psCard(page: Page) {
  return page
    .getByText('Ps (PRISM estimate)', { exact: true })
    .locator('xpath=ancestor::div[contains(@class, "rounded-lg")][1]');
}

test.describe('PRISM scoring', () => {
  let pageErrors: string[] = [];

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    collectErrors(page, pageErrors);
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    // Let the first-visit seed finish before reading the dashboard.
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  });

  test.afterEach(() => {
    expect(pageErrors).toEqual([]);
  });

  test('a partly scored project shows no total or Ps, and leaves Average Ps alone', async ({ page }) => {
    const before = await averagePs(page);
    const id = await addProject(page, 'E2E Partial PRISM');

    await page.goto(`/pipeline/${id}/prism`);
    await page
      .getByRole('toolbar', { name: / score$/ })
      .first()
      .getByRole('button', { name: 'Score 7 of 10' })
      .click();
    await expect(page.getByText('0 of 7 scored')).toBeVisible();

    await page.goto(`/pipeline/${id}`);
    await expect(page.getByText('0 of 7 scored')).toBeVisible();
    await expect(psCard(page)).toContainText('—');
    await expect(psCard(page)).not.toContainText('%');

    expect(await averagePs(page)).toBe(before);
  });

  test('scoring all 7 criteria shows a total and Ps that survive a reload', { tag: '@engines' }, async ({ page }) => {
    const id = await addProject(page, 'E2E Full PRISM');

    await page.goto(`/pipeline/${id}/prism`);
    await scoreWholeCard(page, 6);
    await expect(page.getByText('60.0', { exact: true })).toBeVisible();
    await expect(page.getByText('49%', { exact: true })).toBeVisible();

    // The DAL debounces the save; wait for it before reloading.
    await expect
      .poll(async () => (await storedProjects(page)).find((p) => p.id === id)?.prismEvaluations.at(-1)?.calculations.totalScore)
      .toBeCloseTo(60, 5);
    await page.reload();
    await expect(page.getByText('60.0', { exact: true })).toBeVisible();
    await expect(page.getByText('49%', { exact: true })).toBeVisible();

    await page.goto(`/pipeline/${id}`);
    await expect(page.getByText('60.0', { exact: true })).toBeVisible();
    await expect(psCard(page)).toContainText('49%');
  });

  test("two people score one project on one laptop: the team's score is their mean, and each card is its own", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    const id = await addProject(page, 'E2E Team PRISM');
    const evaluation = async () => (await storedProjects(page)).find((p) => p.id === id)?.prismEvaluations.at(-1);
    const cardOf = async (name: string) => {
      const stored = await evaluation();
      const rater = stored?.raters.find((r) => r.name === name);
      return stored?.raterScores.find((rs) => rs.raterId === rater?.id)?.criterionScores.flatMap((c) => c.subFactorScores.map((sf) => sf.score));
    };

    await page.goto(`/pipeline/${id}/prism`);
    await page.getByLabel('Whose card is this?').fill('Ana');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: 'Ana’s PRISM card' })).toBeVisible();
    await scoreWholeCard(page, 8);
    await expect(page.getByText('80.0', { exact: true })).toBeVisible();

    // One person's score is not the team's yet.
    await page.getByRole('tab', { name: 'Group' }).click();
    const team = page.getByRole('region', { name: 'Team Score' });
    await expect(team.getByText('Needs a second rater')).toBeVisible();
    await team.getByRole('button', { name: 'Add Rater' }).click();
    await team.getByLabel('New rater’s name').fill('Ben');
    await page.keyboard.press('Enter');
    await expect(team.getByRole('listitem')).toContainText('Ben');
    await team.getByRole('button', { name: 'Open Ben’s card' }).click();

    // Ben scores without seeing Ana's.
    const ben = page.getByRole('region', { name: 'Ben’s PRISM card' });
    await expect(ben.getByText('Team score hidden until this card is complete')).toBeVisible();
    await expect(page.getByText('80.0', { exact: true })).toHaveCount(0);
    await scoreWholeCard(page, 5);
    await expect(ben.getByText('50.0', { exact: true })).toBeVisible();
    await expect(ben.getByText('65.0', { exact: true })).toBeVisible();
    await expect.poll(async () => (await evaluation())?.calculations.totalScore).toBeCloseTo(65, 5);
    expect(await cardOf('Ana')).toEqual(Array<number>(20).fill(8));

    await page.reload();
    await page.getByRole('tab', { name: 'Group' }).click();
    await expect(team.getByText('65.0', { exact: true })).toBeVisible();
    await expect(team.getByText('Mean of 2 raters')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Scores by rater' }).getByRole('row', { name: /^Product Advantage/ }).getByRole('cell')).toHaveText(['8.0', '5.0', '1.50']);
    expect(await cardOf('Ana')).toEqual(Array<number>(20).fill(8));
    expect(await cardOf('Ben')).toEqual(Array<number>(20).fill(5));

    await page.goto(`/pipeline/${id}`);
    await expect(page.getByText('65.0', { exact: true })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('on a sample project a score goes on the card named on screen, and removing a rater can be undone', async ({ page }) => {
    const raters = async () =>
      (await storedProjects(page)).find((p) => p.id === 'proj-hffr-pa6')!.prismEvaluations.at(-1)!;
    await page.goto('/pipeline/proj-hffr-pa6/prism');
    const before = await raters();
    await page.getByRole('group', { name: 'PRISM raters' }).getByRole('button', { name: /^Kenji Watanabe/ }).click();
    await expect(page.getByRole('region', { name: 'Kenji Watanabe’s PRISM card' })).toBeVisible();
    await page.getByRole('toolbar', { name: / score$/ }).first().getByRole('button', { name: 'Score 1 of 10' }).click();
    const kenji = before.raters.find((r) => r.name === 'Kenji Watanabe')!.id;
    const others = (evaluation: Awaited<ReturnType<typeof raters>>) => evaluation.raterScores.filter((rs) => rs.raterId !== kenji);
    await expect.poll(async () => (await raters()).raterScores.find((rs) => rs.raterId === kenji)!.criterionScores[0]!.subFactorScores[0]!.score).toBe(1);
    expect(others(await raters())).toEqual(others(before));

    await page.getByRole('button', { name: 'Remove Kenji Watanabe' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Rater' }).click();
    await expect.poll(async () => (await raters()).raters.length).toBe(before.raters.length - 1);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(async () => (await raters()).raters.map((r) => r.id)).toEqual(before.raters.map((r) => r.id));
  });

  // UX review 2026-12-15: a tap saved at once, with no way back.
  test('Undo last score takes a tap back, and the undo survives a reload', { tag: '@engines' }, async ({ page }) => {
    const id = await addProject(page, 'E2E Undo PRISM');
    await page.goto(`/pipeline/${id}/prism`);
    const first = page.getByRole('toolbar', { name: / score$/ }).first();
    const undo = page.getByRole('button', { name: 'Undo last score' });
    await expect(undo).toBeDisabled();

    await first.getByRole('button', { name: 'Score 7 of 10' }).click();
    await first.getByRole('button', { name: 'Score 4 of 10' }).click();
    await undo.click();
    await expect(first.getByRole('button', { name: 'Score 7 of 10' })).toHaveAttribute('aria-pressed', 'true');
    await expect(undo).toBeDisabled();

    const storedFirst = async () =>
      (await storedProjects(page)).find((p) => p.id === id)?.prismEvaluations.at(-1)?.raterScores[0]?.criterionScores[0]?.subFactorScores[0]?.score;
    await expect.poll(storedFirst).toBe(7);
    await page.reload();
    await expect(first.getByRole('button', { name: 'Score 7 of 10' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('the project card ranks strengths by weighted impact', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await expect(page.getByRole('list', { name: 'Top strengths' }).getByRole('listitem')).toHaveText([
      'Product Advantage+7.5',
      'Customer Need Level+4.7',
      'Market Attractiveness+4.2',
    ]);
    await expect(page.getByText('Biggest weakness').locator('xpath=following-sibling::*[1]')).toHaveText('None');
  });

  test('the PRISM estimate and the ECV Ps carry different names', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await expect(psCard(page)).toContainText(
      'Ps approximation from examples Cooper published (2025), never checked against outcomes. The exact algorithm was not disclosed.',
    );

    await page.goto('/pipeline/proj-hffr-pa6/financials');
    await expect(page.getByText('Ps (Pc × Pt)').first()).toBeVisible();
    await expect(page.getByText('Ps (PRISM estimate)')).toHaveCount(0);
  });

  test("the AI jury's consensus sits beside the team's score and never moves it", async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6/prism');
    await page.getByRole('tab', { name: 'Group' }).click();
    await expect(page.getByRole('heading', { name: 'AI Consensus 66.4, 8.0 Below the Team' })).toBeVisible();

    // A new Claude run replaces the sample one; Gemini joins. 60, 68.0, 74.8 and 60 give
    // a median of 64: DeepSeek is out of band and the other three average 62.7.
    await addAiRun(page, 'Claude', 6);
    await addAiRun(page, 'Gemini', 6);
    await expect(page.getByRole('heading', { name: 'AI Consensus 62.7, 11.7 Below the Team' })).toBeVisible();
    await expect(page.getByRole('row', { name: /^Sample run \(Claude\)/ })).toContainText('Superseded');
    await expect(page.getByRole('row', { name: /^Gap/ })).toContainText('Probe the gap');

    // 3 team raters, 3 sample runs and the 2 new ones, saved before the reload.
    await expect
      .poll(async () => (await storedProjects(page)).find((p) => p.id === 'proj-hffr-pa6')?.prismEvaluations.at(-1)?.raters.length)
      .toBe(8);
    await page.reload();
    await page.getByRole('tab', { name: 'Group' }).click();
    await expect(page.getByRole('heading', { name: 'AI Consensus 62.7, 11.7 Below the Team' })).toBeVisible();

    await page.goto('/pipeline/proj-hffr-pa6');
    await expect(page.getByText('74.4', { exact: true })).toBeVisible();
    await expect(page.getByText('AI consensus', { exact: true }).locator('xpath=..')).toContainText('62.7');
    await expect(psCard(page)).toContainText('69%');
  });

  // Scores saved before Cooper's wording keep their numbers and say so.
  test('an evaluation saved on the earlier wording keeps its score and is marked', async ({ page }) => {
    await page.evaluate(() => {
      const projects = JSON.parse(localStorage.getItem('prismos-prism-projects') ?? '[]') as Array<{ id: string; prismEvaluations: Array<{ criteriaVersion?: number }> }>;
      for (const evaluation of projects.find((p) => p.id === 'proj-hffr-pa6')?.prismEvaluations ?? []) delete evaluation.criteriaVersion;
      localStorage.setItem('prismos-prism-projects', JSON.stringify(projects));
    });
    await page.goto('/pipeline/proj-hffr-pa6/prism');
    await expect(page.getByText('Earlier wording', { exact: true })).toBeVisible();
    await expect(page.getByText(/^Updated Aug 1[12], 2026$/)).toBeVisible();
    await expect(page.getByText('74.4', { exact: true })).toBeVisible();

    await page.goto('/pipeline/proj-pcr-color-concentrate/prism');
    await expect(page.getByText('Total PRISM Score')).toBeVisible();
    await expect(page.getByText('Earlier wording', { exact: true })).toHaveCount(0);
  });
});

// A run keeps the prompt it answered and the output as pasted, read-only, across a reload.
test.describe('AI audit trail', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('a pasted run shows the prompt it answered, with its version, after a reload', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6/prism');
    await page.getByRole('button', { name: 'Generate AI Prompt' }).click();
    const promptDialog = page.getByRole('dialog');
    await expect(promptDialog).toContainText('PRISM PROMPT prism-score/6');
    const promptText = await promptDialog.locator('.whitespace-pre-wrap').innerText();
    await promptDialog.getByRole('button', { name: 'Copy to Clipboard' }).click();
    await expect(promptDialog.getByRole('button', { name: 'Copied' })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('tab', { name: 'Group' }).click();
    await addAiRun(page, 'Mistral', 6);

    await page.reload();
    await page.getByRole('tab', { name: 'Group' }).click();
    const row = page.getByRole('row').filter({ hasText: /^Mistral/ });
    await row.getByRole('button', { name: 'View prompt for Mistral' }).click();
    const stored = page.getByRole('dialog', { name: 'Prompt answered by Mistral' });
    await expect(stored).toContainText('Prompt version: prism-score/6');
    expect((await stored.locator('pre').innerText()).trim()).toBe(promptText.trim());
    await page.keyboard.press('Escape');

    await row.getByRole('button', { name: 'View pasted output for Mistral' }).click();
    await expect(page.getByRole('dialog', { name: 'Output pasted from Mistral' })).toContainText('"scores"');
  });

  // The AI-PRISM sections survive a reload and open by keyboard; a stated Ps changes nothing.
  test('a run keeps its bear case and risk register, and its stated Ps is ignored', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6/prism');
    await page.getByRole('tab', { name: 'Group' }).click();
    await addAiRun(page, 'Mistral', 6, {
      ps: 99,
      totalSd: 6.5,
      bearCase: 'The incumbent matches the price within a year.',
      risks: [{ risk: 'Scale-up yield', likelihood: 'Medium', impact: 'high', mitigation: 'Pilot run first.' }],
    });

    await page.reload();
    await page.getByRole('tab', { name: 'Group' }).click();
    const row = page.getByRole('row').filter({ hasText: /^Mistral/ });
    await expect(row).toContainText('±6.5');
    await expect(row).toContainText('60.0');
    await expect(row).not.toContainText('99');
    const toggle = row.getByRole('button', { name: 'Mistral', exact: true });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('The incumbent matches the price within a year.')).toBeVisible();
    await expect(page.getByRole('row', { name: /Scale-up yield/ }).last()).toContainText('MediumHighPilot run first.');
  });
});

// Plain HTTP has no Clipboard API. The fallback must still copy from inside a dialog's focus trap,
// not just show Copied.
test.describe('Copy without the Clipboard API', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('the prompt dialog puts the prompt on the clipboard', async ({ page }) => {
    await page.addInitScript(() => {
      const real = navigator.clipboard;
      Object.assign(window, { realClipboard: real });
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    });

    await page.goto('/pipeline/proj-hffr-pa6/prism');
    await page.evaluate(() => (window as unknown as { realClipboard: Clipboard }).realClipboard.writeText('before'));
    await page.getByRole('button', { name: 'Generate AI Prompt' }).click();
    const dialog = page.getByRole('dialog');
    const promptText = await dialog.locator('.whitespace-pre-wrap').innerText();
    await dialog.getByRole('button', { name: 'Copy to Clipboard' }).click();
    await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible();
    await expect(dialog).toBeVisible();
    const copied = await page.evaluate(() => (window as unknown as { realClipboard: Clipboard }).realClipboard.readText());
    expect(copied.trim()).toBe(promptText.trim());
  });
});
