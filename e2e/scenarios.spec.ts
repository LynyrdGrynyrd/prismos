import { test, expect } from '@playwright/test';

test.describe('Scenarios page', () => {
  test.beforeEach(async ({ page }) => {
    // Seed demo data by visiting home first
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.goto('/scenarios');
    await page.waitForSelector('#scenario-name', { timeout: 15000 });
  });

  test('renders scenario name input and project checklist', async ({ page }) => {
    await expect(page.locator('#scenario-name')).toBeVisible();
    // There should be at least one project checkbox
    const checkboxes = page.getByRole('checkbox');
    await expect(checkboxes.first()).toBeVisible();
  });

  test('metrics section is present', async ({ page }) => {
    await expect(
      page.getByText(/ECV|Portfolio|Total Resources|NPVI/i).first()
    ).toBeVisible({ timeout: 8000 });
  });

  test('toggling a project off updates the checklist state', async ({ page }) => {
    // Find the first checked checkbox and record its id so we can re-locate it
    const firstChecked = page.getByRole('checkbox', { checked: true }).first();
    await expect(firstChecked).toBeVisible();
    const projectId = await firstChecked.getAttribute('id');
    await firstChecked.click();
    // Re-locate by id — Radix Checkbox uses data-state attribute
    const sameCheckbox = page.locator(`#${projectId}`);
    await expect(sameCheckbox).toHaveAttribute('data-state', 'unchecked', { timeout: 5000 });
  });

  test('a budget run leaves out the project that loses money, says why, undoes, and stores nothing until Save', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    const PIGMENT = 'Strain-Indicating Pigment System';
    const pigment = page.getByRole('checkbox', { name: new RegExp(`^${PIGMENT}`) });
    const all = await page.getByRole('checkbox').count();
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(all);
    // One optimizer: one budget field, one Run.
    await expect(page.getByRole('button', { name: 'Run' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Run' }).click();
    await expect(page.getByText('Enter a budget above $0.')).toBeVisible();
    await expect(page.getByLabel('Budget ($)')).toBeFocused();

    // Enough for every project worth funding, and more than twice what the pigment asks for.
    await page.getByLabel('Budget ($)').fill('20000000');
    await page.getByRole('button', { name: 'Run' }).dblclick();
    const result = page.getByRole('status').filter({ hasText: /^Funds \d+ of \d+ projects for \$[\d.]+M of the \$20\.0M budget\./ });
    await expect(result).toBeVisible();
    await expect(result.getByRole('term').filter({ hasText: 'Worth $0 or less:' }).locator('xpath=following-sibling::dd')).toHaveText(PIGMENT);
    await expect(pigment).not.toBeChecked();
    await expect(page.getByText(/^\d+% of the \$20\.0M budget$/)).toBeVisible();
    const hold = page.getByRole('list', { name: 'Hold' });
    await expect(hold).toContainText(PIGMENT);
    // No budget says anything about a project nobody can value yet.
    const early = 'Laser-Marking Additive for Dark Polymers';
    await expect(hold).not.toContainText(early);
    await expect(page.getByRole('list', { name: 'Not valued yet' }).getByRole('listitem').filter({ hasText: early })).toContainText('Too early at Gate 1');
    await expect(page.getByRole('link', { name: `Gate 1 review: ${early}` })).toBeVisible();

    await result.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(all);
    await expect(page.getByRole('button', { name: 'Run' })).toBeFocused();

    // A run is a draft: a reload is back where the page starts.
    await page.getByRole('button', { name: 'Run' }).click();
    await expect(pigment).not.toBeChecked();
    await page.reload();
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(all);

    // Saved, it comes back, and its decisions lead to the gate review.
    await page.getByLabel('Budget ($)').fill('20000000');
    await page.getByRole('button', { name: 'Run' }).click();
    await page.locator('#scenario-name').fill('Within 20M');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.reload();
    await page.getByRole('combobox', { name: 'Load saved scenario' }).click();
    await page.getByRole('option', { name: 'Within 20M' }).click();
    await expect(pigment).not.toBeChecked();
    await hold.getByRole('link', { name: `Gate 3 review: ${PIGMENT}` }).click();
    await expect(page.getByRole('heading', { level: 1, name: PIGMENT })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Record the Gate 3 decision' })).toBeInViewport();
    expect(errors).toEqual([]);
  });

  test('the exact method finds the same or more ECV, and a budget too small says so', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Method' }).click();
    await page.getByRole('option', { name: 'Highest total ECV (exact)' }).click();
    await page.getByLabel('Budget ($)').fill('5000000');
    await page.getByRole('button', { name: 'Run' }).click();
    await expect(page.getByText(/more ECV than ranking by PI\.$|Ranking by PI reaches the same ECV\.$/)).toBeVisible();
    await page.getByLabel('Budget ($)').fill('100');
    await page.getByRole('button', { name: 'Run' }).click();
    await expect(page.getByText(/^Nothing fits \$100: the cheapest project worth funding costs \$\d+K\.$/)).toBeVisible();
  });

  test('saving a scenario shows it in the Load scenario dropdown', async ({ page }) => {
    await page.locator('#scenario-name').fill('Test Scenario E2E');
    await page.getByRole('button', { name: /^save$/i }).click();
    await expect(page.getByRole('combobox', { name: /load saved scenario/i })).toBeVisible({ timeout: 5000 });
  });

  test('Undo after a budget run survives a reload, whether the run was saved or not', async ({ page }) => {
    const pigment = page.getByRole('checkbox', { name: /^Strain-Indicating Pigment System/ });
    const converter = page.getByRole('checkbox', { name: /^Chemically Recycled PE Film Grade/ });
    // The user's own selection: a run would swap the two.
    const isMyOwn = async () => {
      await expect(pigment).toBeChecked();
      await expect(converter).not.toBeChecked();
    };
    const reopen = async () => {
      await page.reload();
      await page.getByRole('combobox', { name: 'Load saved scenario' }).click();
      await page.getByRole('option', { name: 'My pick' }).click();
      await expect(page.locator('#scenario-name')).toHaveValue('My pick');
    };
    const run = async () => {
      await page.getByLabel('Budget ($)').fill('20000000');
      await page.getByRole('button', { name: 'Run' }).click();
      await expect(pigment).not.toBeChecked();
      await expect(converter).toBeChecked();
    };
    const undo = () => page.getByRole('button', { name: 'Undo' }).click();
    await converter.click();
    await page.locator('#scenario-name').fill('My pick');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Scenario "My pick" saved.')).toBeVisible();

    await run();
    await undo();
    await isMyOwn();
    await reopen();
    await isMyOwn();

    // A run already stored is undone on screen, and in storage with the next Update.
    await run();
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByText('Scenario "My pick" updated.')).toHaveCount(1);
    await undo();
    await isMyOwn();
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByText('Scenario "My pick" updated.')).toHaveCount(2);
    await reopen();
    await isMyOwn();
  });

  test('an edit and a delete of a scenario survive a reload', async ({ page }) => {
    const load = page.getByRole('combobox', { name: 'Load saved scenario' });
    const open = async (name: string) => {
      await load.click();
      await page.getByRole('option', { name }).click();
      await expect(page.locator('#scenario-name')).toHaveValue(name);
    };
    await page.locator('#scenario-name').fill('Budget cut');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Scenario "Budget cut" saved.')).toBeVisible();

    await page.locator('#scenario-name').fill('Deeper cut');
    await page.getByRole('button', { name: 'None' }).click();
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByText('Scenario "Deeper cut" updated.')).toBeVisible();
    await page.reload();
    await open('Deeper cut');
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete Scenario' }).click();
    await expect(page.getByText('Scenario "Deeper cut" deleted.')).toBeVisible();
    await page.reload();
    await expect(page.locator('#scenario-name')).toBeVisible();
    await expect(load).toHaveCount(0);
  });
});
